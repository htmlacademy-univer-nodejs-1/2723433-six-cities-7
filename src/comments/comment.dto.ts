import type { Types } from 'mongoose';
import type { Comment } from '../types/comment.js';

export type CreateCommentDto = Pick<Comment, 'text' | 'rating'> & {
  authorId: Types.ObjectId;
  offerId: Types.ObjectId;
};
