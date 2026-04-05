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

interface BufferTag {
  id: string;
  name: string;
  color: string;
}

interface BufferMember {
  id: string;
  email: string;
  avatar: string;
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

export async function getTags(token: string, organizationId: string): Promise<BufferTag[]> {
  if (!/^[a-zA-Z0-9_-]+$/.test(organizationId)) {
    throw new Error("Invalid organization ID format");
  }

  const data = await bufferGraphQL(
    token,
    `query GetTags($orgId: OrganizationId!) {
      tags(input: { organizationId: $orgId }) {
        id
        name
        color
      }
    }`,
    { orgId: organizationId }
  );
  return data?.tags || [];
}

export async function getMembers(token: string, organizationId: string): Promise<BufferMember[]> {
  if (!/^[a-zA-Z0-9_-]+$/.test(organizationId)) {
    throw new Error("Invalid organization ID format");
  }

  const data = await bufferGraphQL(
    token,
    `query GetMembers {
      account {
        organizations {
          id
          members {
            totalCount
            edges {
              node {
                id
                email
                avatar
              }
            }
          }
        }
      }
    }`
  );
  const orgs = data?.account?.organizations || [];
  const org = orgs.find((o: any) => o.id === organizationId);
  if (!org) return [];
  if (org.members?.edges) return org.members.edges.map((e: any) => e.node);
  if (Array.isArray(org.members)) return org.members;
  return [];
}

export async function createBufferPost(
  token: string,
  channelId: string,
  text: string,
  options?: { tagIds?: string[]; assignedToId?: string }
): Promise<BufferPostResult> {
  if (!/^[a-zA-Z0-9_-]+$/.test(channelId)) {
    throw new Error("Invalid channel ID format");
  }

  const variables: Record<string, any> = { text, channelId };
  if (options?.tagIds && options.tagIds.length > 0) {
    variables.tagIds = options.tagIds;
  }
  if (options?.assignedToId) {
    variables.assignedToId = options.assignedToId;
  }

  const tagIdsParam = options?.tagIds?.length ? ", $tagIds: [TagId!]" : "";
  const assignedToIdParam = options?.assignedToId ? ", $assignedToId: UserId" : "";
  const tagIdsInput = options?.tagIds?.length ? ", tagIds: $tagIds" : "";
  const assignedToIdInput = options?.assignedToId ? ", assignedToId: $assignedToId" : "";

  const data = await bufferGraphQL(
    token,
    `mutation CreatePost($text: String!, $channelId: ChannelId!${tagIdsParam}${assignedToIdParam}) {
      createPost(input: {
        text: $text,
        channelId: $channelId,
        schedulingType: notification,
        mode: addToQueue,
        saveToDraft: true${tagIdsInput}${assignedToIdInput}
      }) {
        __typename
        ... on PostActionSuccess {
          post {
            id
            text
            tags {
              id
              name
            }
          }
        }
        ... on MutationError {
          message
        }
      }
    }`,
    variables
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
