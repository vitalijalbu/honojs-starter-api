export enum PostStatus {
  Draft = 'draft',
  Published = 'published',
}

export const postStatusValues = [PostStatus.Draft, PostStatus.Published] as const
