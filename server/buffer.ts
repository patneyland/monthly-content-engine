const BUFFER_API_URL = "https://api.buffer.com";

interface BufferOrganization {
  id: string;
  name: string;
  ownerEmail: string;
}

interface BufferChannel {
  id: string;
  name: string;
  displayName: string;
  service: string;
  avatar: string;
  isQueuePaused: boolean;
}

interface BufferPostResult {
  id: string;
  text: string;
}

async function bufferGraphQL(token: string, query: string, variables?: Record<string, any>): Promise<any> {
  const body: any = { query };
  if (variables) body.variables = variables;

  const res = await fetch(BUFFER_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    if (res.status === 401 || res.status === 403) {
      throw new Error("Invalid or expired Buffer access token. Please check your token in Settings.");
    }
    throw new Error(`Buffer API error (${res.status}): ${text}`);
  }

  const json = await res.json();
  if (json.errors && json.errors.length > 0) {
    throw new Error(`Buffer GraphQL error: ${json.errors.map((e: any) => e.message).join(", ")}`);
  }
  return json.data;
}

export async function getOrganizations(token: string): Promise<BufferOrganization[]> {
  const data = await bufferGraphQL(
    token,
    `query GetOrganizations {
      account {
        organizations {
          id
          name
          ownerEmail
        }
      }
    }`
  );
  return data?.account?.organizations || [];
}

export async function getChannels(token: string, organizationId: string): Promise<BufferChannel[]> {
  if (!/^[a-zA-Z0-9_-]+$/.test(organizationId)) {
    throw new Error("Invalid organization ID format");
  }

  const data = await bufferGraphQL(
    token,
    `query GetChannels($orgId: OrganizationId!) {
      channels(input: { organizationId: $orgId }) {
        id
        name
        displayName
        service
        avatar
        isQueuePaused
      }
    }`,
    { orgId: organizationId }
  );
  return data?.channels || [];
}

export async function createBufferPost(
  token: string,
  channelId: string,
  text: string
): Promise<BufferPostResult> {
  if (!/^[a-zA-Z0-9_-]+$/.test(channelId)) {
    throw new Error("Invalid channel ID format");
  }

  const data = await bufferGraphQL(
    token,
    `mutation CreatePost($text: String!, $channelId: String!, $schedulingType: SchedulingType!, $mode: Mode!) {
      createPost(input: {
        text: $text,
        channelId: $channelId,
        schedulingType: $schedulingType,
        mode: $mode
      }) {
        __typename
        ... on PostActionSuccess {
          post {
            id
            text
          }
        }
        ... on MutationError {
          message
        }
      }
    }`,
    {
      text,
      channelId,
      schedulingType: "automatic",
      mode: "addToQueue",
    }
  );

  const result = data?.createPost;
  if (!result) {
    throw new Error("No response received from Buffer");
  }
  if (result.__typename === "MutationError" || result.message) {
    throw new Error(`Buffer publish error: ${result.message}`);
  }
  if (!result.post?.id) {
    throw new Error("Buffer returned an unexpected response format");
  }
  return result.post;
}
