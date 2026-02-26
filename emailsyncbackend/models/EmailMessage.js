// // models/EmailMessage.js
// const mongoose = require("mongoose");

// const attachmentSchema = new mongoose.Schema({
//   filename: String,
//   mimeType: String,
//   data: String,
//   attachmentId: String
// }, { _id: false });

// const emailMessageSchema = new mongoose.Schema({
//   messageId: { type: String, required: true },
//   subject: String,
//   from: String,
//   body: String,
//   attachments: [attachmentSchema],
//   createdAt: { type: Date, default: Date.now }
// });

// module.exports = mongoose.model("EmailMessage", emailMessageSchema);

const mongoose = require("mongoose");
const { Schema } = mongoose;

const EmailMessageSchema = new Schema(
  {
    messageId: { type: String, required: true, unique: true },
threadId: { type: String, index: true },
 userEmail: { type: String, required: true },
    accountId: { type: Schema.Types.ObjectId, ref: "Account" },
    accountName: { type: String },
    contactEmail: { type: String },
    contactName: { type: String },
    subject: { type: String },
    from: { type: String },
    //  to: { type: String }, 
    to: [{ type: String }],

    body: { type: String },
     direction: {
      type: String,
      enum: ["sent", "received"],
      required: true
    },
    attachments: [
      {
        filename: String,
        mimeType: String,
        data: String, // base64
      },
    ],
    read: { type: Boolean, default: false },
    archived: { type: Boolean, default: false },
  threadDate: {
      type: Date,
      index: true
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("EmailMessage", EmailMessageSchema);
