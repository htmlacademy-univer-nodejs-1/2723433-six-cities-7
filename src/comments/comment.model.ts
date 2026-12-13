import { Schema, type Connection, type HydratedDocument } from 'mongoose';
import type { CreateCommentDto } from './comment.dto.js';

export type CommentEntity = CreateCommentDto & { createdAt: Date; updatedAt: Date };
export type CommentDocument = HydratedDocument<CommentEntity>;

export const CommentModel = Symbol('CommentModel');
export const COMMENTS_COLLECTION = 'comments';

const schema = new Schema<CommentEntity>({
  text: String,
  rating: Number,
  authorId: { type: Schema.Types.ObjectId, ref: 'User' },
  offerId: { type: Schema.Types.ObjectId, ref: 'Offer' },
}, { collection: COMMENTS_COLLECTION, timestamps: true });

schema.index({ offerId: 1, createdAt: -1, _id: -1 });
schema.virtual('publicationDate').get(function (this: CommentDocument) {
  return this.createdAt;
});
schema.set('toJSON', { virtuals: true });

export const createCommentModel = (connection: Connection) =>
  connection.model<CommentEntity>('Comment', schema);
