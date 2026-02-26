const mongoose = require("mongoose");
const sendApprovalEmail = require('../utils/sendApprovalEmail'); // Adjust path
//const Contact = require("../models/ContactNewModel");  
const Account = require("../models/AccountNewModel")
const approvalSchema = new mongoose.Schema(
  {
    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "clientAccount",
      required: true,
    },
    filename: { type: String, required: true },
    fileUrl: { type: String, required: true },
    clientEmail: { type: String, required: true },
    description: { type: String },
    status: {
      type: String,
      enum: ["pending", "approved", "cancelled"],
      default: "pending",
    },
  },
  { timestamps: true }
);

// ?? AUTO-SEND EMAIL ON NEW APPROVAL (post-save middleware)
//approvalSchema.post('save', async function(doc) {
 // if (doc.status === 'pending') { // Only for new pending approvals
 //   console.log(`?? Auto-email trigger for ${doc.filename} ? ${doc.clientEmail}`);
 //   console.log("approval doc",doc)
 //   try {
   //   await sendApprovalEmail({
   //     to: doc.clientEmail,
   //     subject: `Document Approval Required: ${doc.filename}`,
    //    html: `
     //     <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      //      <h2 style="color: #333;">Document Approval Request</h2>
      //      <p>Hello,</p>
      //      <p>Please review the document:</p>
        //    <div style="background: #f5f5f5; padding: 20px; border-radius: 8px;">
        //      <h3 style="margin-top: 0;"><strong>${doc.filename}</strong></h3>
        //      <p><strong>Description:</strong> ${doc.description || 'No description'}</p>
             
         //   </div>
        //    <p><strong>Next Steps:</strong></p>
        //    <ul>
         //     <li>Login: <a href="https://snptaxes.com">snptaxes.com</a></li>
         //     <li>Find document & click Approve/Decline</li>
         //   </ul>
         //   <p>Thank you,<br><strong>Firm Docs Team</strong></p>
        //  </div>
      //  `
   //   });
   //   console.log(`? AUTO-EMAIL sent to ${doc.clientEmail}`);
  //  } catch (error) {
    //  console.error(`? AUTO-EMAIL failed for ${doc.clientEmail}:`, error.message);
  //  }
 // }
//});

// AUTO-SEND EMAIL ON NEW APPROVAL (post-save middleware)
approvalSchema.post("save", async function (doc) {
  if (doc.status !== "pending") return;

  try {
    // 1?? get account
    const account = await Account.findById(doc.accountId).lean();

    if (!account) {
      console.log("Account not found:", doc.accountId);
      return;
    }

    // 2?? check if any contact has canNotify = true
    const canSend = account.contacts?.some(c => c.canNotify === true);

    if (!canSend) {
      console.log("No contacts with canNotify=true — email not sent");
      return;
    }

    // 3?? send email only to doc.clientEmail
    await sendApprovalEmail({
     // to: doc.clientEmail,
to:"nag.venkata@snpsofttech.com",
      subject: `Document Approval Required: ${doc.filename}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Document Approval Request</h2>

          <p>Hello,</p>

          <p>A document has been shared that requires your approval.</p>

          <div style="background:#f5f5f5;padding:20px;border-radius:8px;">
            <h3><strong>${doc.filename}</strong></h3>
            <p><strong>Description:</strong> ${doc.description || "No description"}</p>
            <p><a href="${doc.fileUrl}">Download document</a></p>
          </div>

          <p><strong>Next Steps:</strong></p>
          <ul>
            <li>Login at snptaxes.com</li>
            <li>Open Documents ? Approvals</li>
            <li>Approve or Decline</li>
          </ul>

          <p>Thank you,<br><strong>Firm Docs Team</strong></p>
        </div>
      `
    });

    console.log("Email sent because at least one contact had canNotify=true");

  } catch (err) {
    console.error("AUTO EMAIL ERROR:", err.message);
  }
});
module.exports = mongoose.model("Approval", approvalSchema);
