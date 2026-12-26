import mongoose from 'mongoose';

const folderSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 40, unique: true },
  },
  { timestamps: true },
);

export default mongoose.model('Folder', folderSchema);
