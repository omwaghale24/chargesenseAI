import mongoose, { Schema } from 'mongoose';

export interface IArticle {
  slug: string;
  title: string;
  category: 'EV_NEWS' | 'EV_GUIDE';
  summary: string;
  content: string;
  author: string;
  tags: string[];
  imageUrl?: string;
  readTimeMinutes: number;
  status: 'DRAFT' | 'PUBLISHED';
  publishedAt: Date;
}

const ArticleSchema = new Schema<IArticle>(
  {
    slug: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true },
    category: { type: String, enum: ['EV_NEWS', 'EV_GUIDE'], required: true, index: true },
    summary: { type: String, required: true },
    content: { type: String, required: true },
    author: { type: String, default: 'ChargeSense Editorial' },
    tags: { type: [String], default: [] },
    imageUrl: { type: String },
    readTimeMinutes: { type: Number, default: 4 },
    status: { type: String, enum: ['DRAFT', 'PUBLISHED'], default: 'PUBLISHED', index: true },
    publishedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true, collection: 'articles' }
);

ArticleSchema.index({ category: 1, status: 1, publishedAt: -1 });

export default (mongoose.models.Article as mongoose.Model<IArticle> | undefined) ?? mongoose.model<IArticle>('Article', ArticleSchema);
