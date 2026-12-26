import mongoose from 'mongoose';

const scriptSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, maxlength: 120, default: 'Untitled script' },
    content: { type: String, default: '' },
    folder: { type: mongoose.Schema.Types.ObjectId, ref: 'Folder', default: null },
    font: { type: String, enum: ['Courier Prime', 'Special Elite', 'Georgia', 'Arial'], default: 'Courier Prime' },
    fontSize: { type: Number, min: 12, max: 24, default: 16 },
    alignment: { type: String, enum: ['left', 'center', 'right', 'justify'], default: 'left' },
  },
  { timestamps: true },
);

export default mongoose.model('Script', scriptSchema);
