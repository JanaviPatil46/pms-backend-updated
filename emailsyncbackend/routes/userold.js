const express = require("express");
const router = express.Router();
const { google } = require("googleapis");
const User = require("../models/User");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const EmailMessage = require("../models/EmailMessage");

const Account = require("../models/Account");
const Contact = require("../models/Contact");

// sortinh eamil working code
// router.get('/login-with-token/:email', async (req, res) => {
//   try {
//     const { type = 'active' } = req.query;

//     const user = await User.findOne({ email: req.params.email });
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const oAuth2Client = new google.auth.OAuth2(
//       process.env.CLIENT_ID,
//       process.env.CLIENT_SECRET,
//       process.env.REDIRECT_URI
//     );

//     oAuth2Client.setCredentials({ refresh_token: user.refresh_token });

//     const { token } = await oAuth2Client.getAccessToken();
//     oAuth2Client.setCredentials({ access_token: token });

//     const gmail = google.gmail({ version: 'v1', auth: oAuth2Client });

//     const q =
//       type === 'archived'
//         ? '-label:INBOX -label:TRASH'
//         : 'label:INBOX';

//     const messageListResponse = await gmail.users.messages.list({
//       userId: 'me',
//       q,
//       maxResults: 5,
//     });

//     const messages = messageListResponse.data.messages || [];

//     const getAttachmentsFromPayload = async (gmail, messageId, payload) => {
//       const attachments = [];

//       const walkParts = async (parts = []) => {
//         for (const part of parts) {
//           if (part.filename && part.body?.attachmentId) {
//             const attachment = await gmail.users.messages.attachments.get({
//               userId: "me",
//               messageId,
//               id: part.body.attachmentId,
//             });

//             attachments.push({
//               filename: part.filename,
//               mimeType: part.mimeType,
//               data: attachment.data.data,
//               attachmentId: part.body.attachmentId,
//             });
//           }

//           if (part.parts) {
//             await walkParts(part.parts);
//           }
//         }
//       };

//       await walkParts(payload.parts);
//       return attachments;
//     };

//     const messageDetails = await Promise.all(
//       messages.map(async (msg) => {
//         const fullMsg = await gmail.users.messages.get({
//           userId: 'me',
//           id: msg.id,
//           format: 'full',
//         });

//         const headers = fullMsg.data.payload.headers;
//         const subject =
//           headers.find((h) => h.name === 'Subject')?.value || '(No Subject)';
//         const from =
//           headers.find((h) => h.name === 'From')?.value || '(No Sender)';

//         const getBodyFromPayload = (payload) => {
//           if (payload.parts) {
//             for (const part of payload.parts) {
//               if (part.mimeType === 'text/html' && part.body?.data) {
//                 return Buffer.from(part.body.data, 'base64').toString('utf-8');
//               }
//               if (part.mimeType === 'text/plain' && part.body?.data) {
//                 return Buffer.from(part.body.data, 'base64').toString('utf-8');
//               }
//             }
//           } else if (payload.body?.data) {
//             return Buffer.from(payload.body.data, 'base64').toString('utf-8');
//           }
//           return '';
//         };

//         const attachments = await getAttachmentsFromPayload(
//           gmail,
//           msg.id,
//           fullMsg.data.payload
//         );

//         return {
//           id: msg.id,
//           subject,
//           from,
//           body: getBodyFromPayload(fullMsg.data.payload),
//           attachments,
//         };
//       })
//     );

//     // ---------------------------
//     // NEW CONTACT-MATCH LOGIC
//     // ---------------------------

//     // fetch all contacts
//     const contacts = await Contact.find({}, { email: 1, _id: 0 });
// console.log('contacts', contacts);
//     // normalize contact emails
//     const contactEmails = contacts
//       .map(c => (c.email || '').toLowerCase().trim())
//       .filter(Boolean);

//     // helper to extract pure email address
//     const extractEmail = (fromHeader) => {
//       if (!fromHeader) return '';
//       const match = fromHeader.match(/<(.*)>/);
//       return (match ? match[1] : fromHeader).toLowerCase().trim();
//     };

//     // filter messages matching contacts
//     const matchedEmails = messageDetails.filter(m => {
//       const senderEmail = extractEmail(m.from);
//       return contactEmails.includes(senderEmail);
//     });

//     // console only matched emails (as requested)
//     console.log("Emails matching contacts:", matchedEmails);

//     // keep your original response logic unchanged
//     res.json({ emails: matchedEmails });

//     console.log('messageDetails', messageDetails);

//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ error: 'Internal server error' });
//   }
// });

// sorting email working code with account and contact fetch
// router.get('/login-with-token/:email', async (req, res) => {
//   try {
//     const { type = 'active' } = req.query;

//     const user = await User.findOne({ email: req.params.email });
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const oAuth2Client = new google.auth.OAuth2(
//       process.env.CLIENT_ID,
//       process.env.CLIENT_SECRET,
//       process.env.REDIRECT_URI
//     );

//     oAuth2Client.setCredentials({ refresh_token: user.refresh_token });

//     const { token } = await oAuth2Client.getAccessToken();
//     oAuth2Client.setCredentials({ access_token: token });

//     const gmail = google.gmail({ version: 'v1', auth: oAuth2Client });

//     const q =
//       type === 'archived'
//         ? '-label:INBOX -label:TRASH'
//         : 'label:INBOX';

//     const messageListResponse = await gmail.users.messages.list({
//       userId: 'me',
//       q,
//       maxResults: 5,
//     });

//     const messages = messageListResponse.data.messages || [];

//     const getAttachmentsFromPayload = async (gmail, messageId, payload) => {
//       const attachments = [];

//       const walkParts = async (parts = []) => {
//         for (const part of parts) {
//           if (part.filename && part.body?.attachmentId) {
//             const attachment = await gmail.users.messages.attachments.get({
//               userId: "me",
//               messageId,
//               id: part.body.attachmentId,
//             });

//             attachments.push({
//               filename: part.filename,
//               mimeType: part.mimeType,
//               data: attachment.data.data,
//               attachmentId: part.body.attachmentId,
//             });
//           }

//           if (part.parts) {
//             await walkParts(part.parts);
//           }
//         }
//       };

//       await walkParts(payload.parts);
//       return attachments;
//     };

//     const messageDetails = await Promise.all(
//       messages.map(async (msg) => {
//         const fullMsg = await gmail.users.messages.get({
//           userId: 'me',
//           id: msg.id,
//           format: 'full',
//         });

//         const headers = fullMsg.data.payload.headers;
//         const subject =
//           headers.find((h) => h.name === 'Subject')?.value || '(No Subject)';
//         const from =
//           headers.find((h) => h.name === 'From')?.value || '(No Sender)';

//         const getBodyFromPayload = (payload) => {
//           if (payload.parts) {
//             for (const part of payload.parts) {
//               if (part.mimeType === 'text/html' && part.body?.data) {
//                 return Buffer.from(part.body.data, 'base64').toString('utf-8');
//               }
//               if (part.mimeType === 'text/plain' && part.body?.data) {
//                 return Buffer.from(part.body.data, 'base64').toString('utf-8');
//               }
//             }
//           } else if (payload.body?.data) {
//             return Buffer.from(payload.body.data, 'base64').toString('utf-8');
//           }
//           return '';
//         };

//         const attachments = await getAttachmentsFromPayload(
//           gmail,
//           msg.id,
//           fullMsg.data.payload
//         );

//         return {
//           id: msg.id,
//           subject,
//           from,
//           body: getBodyFromPayload(fullMsg.data.payload),
//           attachments,
//         };
//       })
//     );

//     // ---------------------------
//     // CONTACT EMAIL MATCH LOGIC
//     // ---------------------------

//     const contacts = await Contact.find({}, { email: 1, _id: 0 });

//     const contactEmails = contacts
//       .map(c => (c.email || '').toLowerCase().trim())
//       .filter(Boolean);

//     const extractEmail = (fromHeader) => {
//       if (!fromHeader) return '';
//       const match = fromHeader.match(/<(.*)>/);
//       return (match ? match[1] : fromHeader).toLowerCase().trim();
//     };

//     const matchedEmails = messageDetails.filter(m => {
//       const senderEmail = extractEmail(m.from);
//       return contactEmails.includes(senderEmail);
//     });

//     // ---------------------------
//     // NEW ACCOUNT FETCH LOGIC
//     // ---------------------------

// const accountMatches = await Promise.all(
//   matchedEmails.map(async (emailObj) => {
//     const senderEmail = extractEmail(emailObj.from);

//     // 1️⃣ Find contact record by email
//     const contact = await Contact.findOne({ email: senderEmail });

//     if (!contact) {
//       console.log("No contact found for email:", senderEmail);
//       return null;
//     }

//     // 2️⃣ Extract associated accountIds
//     const associatedAccountIds = contact.accountIds || [];

//     if (!associatedAccountIds.length) {
//       console.log("No associated accounts for this contact.");
//       return null;
//     }

//     // ---------------------------
//     // 3️⃣ FETCH ALL ACCOUNTS AT ONCE USING $in
//     // ---------------------------

// const accounts = await Account.find({
//   _id: { $in: associatedAccountIds }
// })
//   .select("_id accountName contacts")
//   .populate({
//     path: "contacts.contact",     // nested reference inside contacts array
//     select: "_id firstName lastName email phone", // optional: choose fields
//     model: "Contact"
//   });

// // Initialize an array to collect accountId + email of contacts with canEmailSync=true
// const accountEmailList = [];

// // Process matched emails
// const filteredMessageDetails = [];

// for (const msg of matchedEmails) {
//   const fullMsg = await gmail.users.messages.get({
//     userId: 'me',
//     id: msg.id,
//     format: 'full',
//   });

//   const headers = fullMsg.data.payload.headers;
//   const subject = headers.find(h => h.name === 'Subject')?.value || '(No Subject)';
//   const from = headers.find(h => h.name === 'From')?.value || '(No Sender)';
//   const senderEmail = extractEmail(from);

//   // Find contact by email
//   const contact = await Contact.findOne({ email: senderEmail });
//   if (!contact) continue;

//   const associatedAccountIds = contact.accountIds || [];
//   if (!associatedAccountIds.length) continue;

//   // Fetch accounts & populate contacts
//   const accounts = await Account.find({
//     _id: { $in: associatedAccountIds }
//   })
//     .select("_id accountName contacts")
//     .populate({
//       path: "contacts.contact",
//       select: "_id firstName lastName email phone",
//       model: "Contact"
//     });

//   // Filter only contacts with canEmailSync = true
//   const formattedAccounts = accounts.map(acc => ({
//     accountId: acc._id,
//     accountName: acc.accountName,
//     contacts: acc.contacts
//       .filter(c => c.canEmailSync)
//       .map(c => ({
//         ...c.contact.toObject(),
//         canLogin: c.canLogin,
//         canNotify: c.canNotify,
//         canEmailSync: c.canEmailSync
//       }))
//   })).filter(acc => acc.contacts.length > 0); // remove accounts with no eligible contacts

//   // Collect accountId + email in separate list
//   formattedAccounts.forEach(acc => {
//     acc.contacts.forEach(c => {
//       accountEmailList.push({
//         accountId: acc.accountId,
//          accountName: acc.accountName, // include account name
//         email: c.email

//       });
//     });
//   });

//   // Skip email if no contact has canEmailSync
//   if (!formattedAccounts.length) continue;

//   // Extract email body
//   const getBodyFromPayload = (payload) => {
//     if (payload.parts) {
//       for (const part of payload.parts) {
//         if (part.mimeType === 'text/html' && part.body?.data) {
//           return Buffer.from(part.body.data, 'base64').toString('utf-8');
//         }
//         if (part.mimeType === 'text/plain' && part.body?.data) {
//           return Buffer.from(part.body.data, 'base64').toString('utf-8');
//         }
//       }
//     } else if (payload.body?.data) {
//       return Buffer.from(payload.body.data, 'base64').toString('utf-8');
//     }
//     return '';
//   };

//   const attachments = await getAttachmentsFromPayload(
//     gmail,
//     msg.id,
//     fullMsg.data.payload
//   );

//   // Include this email in filtered results
//   filteredMessageDetails.push({
//     id: msg.id,
//     subject,
//     from,
//     body: getBodyFromPayload(fullMsg.data.payload),
//     attachments,
//   });
// }

// // ---------------------------
// // Print list of accountId + email of contacts with canEmailSync=true
// // ---------------------------
// console.log("List of emails & accountIds with canEmailSync=true:");
// console.log(JSON.stringify(accountEmailList, null, 2));

// // ---------------------------
// // Send filtered emails in response
// // ---------------------------
// res.json({ emails: filteredMessageDetails });

//     // stop here for now
//     return null;
//   })
// );

//     // ---------------------------
//     // ORIGINAL RESPONSE (unchanged)
//     // ---------------------------
//     res.json({ emails: messageDetails });

//     // console.log('messageDetails', messageDetails);

//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ error: 'Internal server error' });
//   }
// });
// GET /emailsync/user/login-with-token/:email?type=active|archived
// router.get('/login-with-token/:email', async (req, res) => {
//  try {
//     const { type = 'active' } = req.query;

//     const user = await User.findOne({ email: req.params.email });
//     if (!user) return res.status(404).json({ message: 'User not found' });

//    const oAuth2Client = new google.auth.OAuth2(
//       process.env.CLIENT_ID,
//       process.env.CLIENT_SECRET,
//       process.env.REDIRECT_URI
//     );

//     oAuth2Client.setCredentials({ refresh_token: user.refresh_token });

//     const { token } = await oAuth2Client.getAccessToken();
//    oAuth2Client.setCredentials({ access_token: token });

//     const gmail = google.gmail({ version: 'v1', auth: oAuth2Client });

//     // ?? Gmail search query
//     const q =
//       type === 'archived'
//         ? '-label:INBOX -label:TRASH'
//         : 'label:INBOX';

//    const messageListResponse = await gmail.users.messages.list({
//      userId: 'me',
//       q,
//       maxResults: 2,
//     });

//     const messages = messageListResponse.data.messages || [];
// const getAttachmentsFromPayload = async (gmail, messageId, payload) => {
//  const attachments = [];

//   const walkParts = async (parts = []) => {
//     for (const part of parts) {
//       // If this part is an attachment
//      if (part.filename && part.body?.attachmentId) {
//         const attachment = await gmail.users.messages.attachments.get({
//          userId: "me",
//           messageId,
//          id: part.body.attachmentId,
//         });

//        attachments.push({
//           filename: part.filename,
//           mimeType: part.mimeType,
//          data: attachment.data.data, // base64
//  attachmentId: part.body.attachmentId,
//       });
//       }

//       // Recursive (nested parts)
//       if (part.parts) {
//         await walkParts(part.parts);
//       }
//     }
//   };

//   await walkParts(payload.parts);
//   return attachments;
// };

//     const messageDetails = await Promise.all(
//       messages.map(async (msg) => {
//         const fullMsg = await gmail.users.messages.get({
//           userId: 'me',
//           id: msg.id,
//           format: 'full',
//         });

//         const headers = fullMsg.data.payload.headers;
//         const subject =
//           headers.find((h) => h.name === 'Subject')?.value || '(No Subject)';
//         const from =
//           headers.find((h) => h.name === 'From')?.value || '(No Sender)';

//         const getBodyFromPayload = (payload) => {
//          if (payload.parts) {
//             for (const part of payload.parts) {
//               if (part.mimeType === 'text/html' && part.body?.data) {
//                 return Buffer.from(part.body.data, 'base64').toString('utf-8');
//               }
//               if (part.mimeType === 'text/plain' && part.body?.data) {
//                 return Buffer.from(part.body.data, 'base64').toString('utf-8');
//               }
//             }
//           } else if (payload.body?.data) {
//             return Buffer.from(payload.body.data, 'base64').toString('utf-8');
//           }
//           return '';
//         };
//  // ? FETCH ATTACHMENTS HERE
//     const attachments = await getAttachmentsFromPayload(
//       gmail,
//       msg.id,
//       fullMsg.data.payload
//     );
//         return {
//           id: msg.id,
//           subject,
//           from,
//           body: getBodyFromPayload(fullMsg.data.payload),
// attachments,
//         };
//       })
//     );

//     res.json({ emails: messageDetails });
//     console.log('messageDetails', messageDetails);
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ error: 'Internal server error' });
//   }
// });
// 54444
// router.get('/login-with-token/:email', async (req, res) => {
//   try {
//     // 1️⃣ Request type active/archived
//     const { type = 'active' } = req.query;

//     // 2️⃣ Find user
//     const user = await User.findOne({ email: req.params.email });
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     // 3️⃣ Setup OAuth client
//     const oAuth2Client = new google.auth.OAuth2(
//       process.env.CLIENT_ID,
//       process.env.CLIENT_SECRET,
//       process.env.REDIRECT_URI
//     );

//     oAuth2Client.setCredentials({ refresh_token: user.refresh_token });

//     // 4️⃣ Get access token
//     const { token } = await oAuth2Client.getAccessToken();
//     oAuth2Client.setCredentials({ access_token: token });

//     const gmail = google.gmail({ version: 'v1', auth: oAuth2Client });

//     // 5️⃣ Gmail query based on type
//     const q = type === 'archived'
//       ? '-label:INBOX -label:TRASH'
//       : 'label:INBOX';

//     // 6️⃣ Get message list
//     const messageListResponse = await gmail.users.messages.list({
//       userId: 'me',
//       q,
//       maxResults: 2,
//     });

//     const messages = messageListResponse.data.messages || [];

//     // 7️⃣ Attachment extractor
//     const getAttachmentsFromPayload = async (gmail, messageId, payload) => {
//       const attachments = [];

//       const walkParts = async (parts = []) => {
//         for (const part of parts) {
//           if (part.filename && part.body?.attachmentId) {
//             const attachment = await gmail.users.messages.attachments.get({
//               userId: "me",
//               messageId,
//               id: part.body.attachmentId,
//             });

//             attachments.push({
//               filename: part.filename,
//               mimeType: part.mimeType,
//               data: attachment.data.data,
//               attachmentId: part.body.attachmentId,
//             });
//           }

//           if (part.parts) await walkParts(part.parts);
//         }
//       };

//       await walkParts(payload.parts);
//       return attachments;
//     };

//     // 8️⃣ Load contact emails
//     const contacts = await Contact.find({}, { email: 1, _id: 0 });
//     const contactEmails = contacts
//       .map(c => (c.email || '').toLowerCase().trim())
//       .filter(Boolean);

//     // 9️⃣ Helper extract pure email
//     const extractEmail = (fromHeader) => {
//       if (!fromHeader) return '';
//       const match = fromHeader.match(/<(.*)>/);
//       return (match ? match[1] : fromHeader).toLowerCase().trim();
//     };

//     // 🔟 Buffers
//     const filteredMessageDetails = [];
//     const accountEmailList = [];

//     // 1️⃣1️⃣ Loop Gmail messages
//     for (const msg of messages) {
//       const fullMsg = await gmail.users.messages.get({
//         userId: 'me',
//         id: msg.id,
//         format: 'full',
//       });

//       const headers = fullMsg.data.payload.headers;
//       const subject = headers.find(h => h.name === 'Subject')?.value || '(No Subject)';
//       const from = headers.find(h => h.name === 'From')?.value || '(No Sender)';
//       const senderEmail = extractEmail(from);

//       // Skip if sender not in contacts
//       if (!contactEmails.includes(senderEmail)) continue;

//       // Find actual contact
//       const contact = await Contact.findOne({ email: senderEmail });
//       if (!contact) continue;

//       const associatedAccountIds = contact.accountIds || [];
//       if (!associatedAccountIds.length) continue;

//       // 1️⃣2️⃣ Get accounts for that contact
//       const accounts = await Account.find({
//         _id: { $in: associatedAccountIds }
//       })
//         .select("_id accountName contacts")
//         .populate({
//           path: "contacts.contact",
//           select: "_id firstName lastName email phone",
//           model: "Contact"
//         });

//       // 1️⃣3️⃣ Filter accounts with canEmailSync contacts
//       const formattedAccounts = accounts.map(acc => ({
//         accountId: acc._id,
//         accountName: acc.accountName,
//         contacts: acc.contacts
//           .filter(c => c.canEmailSync)
//           .map(c => ({
//             ...c.contact.toObject(),
//             canLogin: c.canLogin,
//             canNotify: c.canNotify,
//             canEmailSync: c.canEmailSync
//           }))
//       })).filter(acc => acc.contacts.length > 0);

//       // 1️⃣4️⃣ Build account-email list
//       formattedAccounts.forEach(acc => {
//         acc.contacts.forEach(c => {
//           accountEmailList.push({
//             accountId: acc.accountId,
//             accountName: acc.accountName,
//             email: c.email
//           });
//         });
//       });

//       if (!formattedAccounts.length) continue;

//       // 1️⃣5️⃣ Body extractor
//       const getBodyFromPayload = (payload) => {
//         if (payload.parts) {
//           for (const part of payload.parts) {
//             if (part.mimeType === 'text/html' && part.body?.data) {
//               return Buffer.from(part.body.data, 'base64').toString('utf-8');
//             }
//             if (part.mimeType === 'text/plain' && part.body?.data) {
//               return Buffer.from(part.body.data, 'base64').toString('utf-8');
//             }
//           }
//         } else if (payload.body?.data) {
//           return Buffer.from(payload.body.data, 'base64').toString('utf-8');
//         }
//         return '';
//       };

//       // 1️⃣6️⃣ Get attachments
//       const attachments = await getAttachmentsFromPayload(
//         gmail,
//         msg.id,
//         fullMsg.data.payload
//       );

//       // 1️⃣7️⃣ Push message details
//       filteredMessageDetails.push({
//         messageId: msg.id,
//         subject,
//         from,
//         body: getBodyFromPayload(fullMsg.data.payload),
//         attachments
//       });
//     }

//     // 1️⃣8️⃣ Log info
//     console.log("List of emails & accountIds with canEmailSync=true:");
//     console.log(JSON.stringify(accountEmailList, null, 2));

//     // 1️⃣9️⃣ SAVE TO DB — duplicate protected
//    // ---------------------------
// // Save all filtered messages to database with account info
// // ---------------------------
// if (filteredMessageDetails.length > 0) {
//   try {
//     const emailDocs = [];

//     for (const msg of filteredMessageDetails) {

//       // 1️⃣ check if this Gmail message already exists
//       const alreadyExists = await EmailMessage.exists({
//         messageId: msg.messageId
//       });

//       // 2️⃣ if present, skip completely
//       if (alreadyExists) {
//         console.log(`Message ${msg.messageId} already exists. Skipping.`);
//         continue;
//       }

//       // 3️⃣ otherwise prepare document normally (no functionality change)
//       const sender = extractEmail(msg.from);

//       const matchingAccounts = accountEmailList.filter(
//         ae => sender === ae.email
//       );

//       matchingAccounts.forEach(acc => {
//         emailDocs.push({
//           messageId: msg.messageId,
//           accountId: acc.accountId,
//           accountName: acc.accountName,
//           contactEmail: acc.email,
//           subject: msg.subject,
//           from: msg.from,
//           body: msg.body,
//           attachments: msg.attachments,
//           read: false,
//           archived: false
//         });
//       });
//     }

//     if (emailDocs.length > 0) {
//       await EmailMessage.insertMany(emailDocs);
//       console.log("Filtered messages saved to database (skipping existing messageIds).");
//     } else {
//       console.log("No new messages to save.");
//     }

//   } catch (dbErr) {
//     console.error("Error saving filtered messages:", dbErr);
//   }
// }

//     // 2️⃣0️⃣ Send response
//     res.json({ emails: filteredMessageDetails });

//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ error: 'Internal server error' });
//   }
// });

// router.get('/login-with-token/:email', async (req, res) => {
//   try {
//     const { type = 'active' } = req.query;

//     const user = await User.findOne({ email: req.params.email });
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const oAuth2Client = new google.auth.OAuth2(
//       process.env.CLIENT_ID,
//       process.env.CLIENT_SECRET,
//       process.env.REDIRECT_URI
//     );
//     oAuth2Client.setCredentials({ refresh_token: user.refresh_token });
//     const { token } = await oAuth2Client.getAccessToken();
//     oAuth2Client.setCredentials({ access_token: token });

//     const gmail = google.gmail({ version: 'v1', auth: oAuth2Client });
//     const q = type === 'archived' ? '-label:INBOX -label:TRASH' : 'label:INBOX';

//     const messageListResponse = await gmail.users.messages.list({
//       userId: 'me',
//       q,
//       maxResults: 5,
//     });

//     const messages = messageListResponse.data.messages || [];

//     const getAttachmentsFromPayload = async (gmail, messageId, payload) => {
//       const attachments = [];
//       const walkParts = async (parts = []) => {
//         for (const part of parts) {
//           if (part.filename && part.body?.attachmentId) {
//             const attachment = await gmail.users.messages.attachments.get({
//               userId: "me",
//               messageId,
//               id: part.body.attachmentId,
//             });
//             attachments.push({
//               filename: part.filename,
//               mimeType: part.mimeType,
//               data: attachment.data.data,
//               attachmentId: part.body.attachmentId,
//             });
//           }
//           if (part.parts) await walkParts(part.parts);
//         }
//       };
//       await walkParts(payload.parts);
//       return attachments;
//     };

//     // ---------------------------
//     // CONTACT EMAILS
//     // ---------------------------
//     const contacts = await Contact.find({}, { email: 1, _id: 0 });
//     const contactEmails = contacts
//       .map(c => (c.email || '').toLowerCase().trim())
//       .filter(Boolean);

//     const extractEmail = (fromHeader) => {
//       if (!fromHeader) return '';
//       const match = fromHeader.match(/<(.*)>/);
//       return (match ? match[1] : fromHeader).toLowerCase().trim();
//     };

//     // ---------------------------
//     // Prepare filtered emails & account-email list
//     // ---------------------------
//     const filteredMessageDetails = [];
//     const accountEmailList = [];

//     for (const msg of messages) {
//       const fullMsg = await gmail.users.messages.get({
//         userId: 'me',
//         id: msg.id,
//         format: 'full',
//       });

//       const headers = fullMsg.data.payload.headers;
//       const subject = headers.find(h => h.name === 'Subject')?.value || '(No Subject)';
//       const from = headers.find(h => h.name === 'From')?.value || '(No Sender)';
//       const senderEmail = extractEmail(from);

//       if (!contactEmails.includes(senderEmail)) continue;

//       const contact = await Contact.findOne({ email: senderEmail });
//       if (!contact) continue;

//       const associatedAccountIds = contact.accountIds || [];
//       if (!associatedAccountIds.length) continue;

//       // Fetch accounts & populate contacts
//       const accounts = await Account.find({
//         _id: { $in: associatedAccountIds }
//       })
//         .select("_id accountName contacts")
//         .populate({
//           path: "contacts.contact",
//           select: "_id firstName lastName email phone",
//           model: "Contact"
//         });

//       // Filter only contacts with canEmailSync = true
//       const formattedAccounts = accounts.map(acc => ({
//         accountId: acc._id,
//         accountName: acc.accountName,
//         contacts: acc.contacts
//           .filter(c => c.canEmailSync)
//           .map(c => ({
//             ...c.contact.toObject(),
//             canLogin: c.canLogin,
//             canNotify: c.canNotify,
//             canEmailSync: c.canEmailSync
//           }))
//       })).filter(acc => acc.contacts.length > 0);

//       // Collect accountId + accountName + email for contacts with canEmailSync=true
//       formattedAccounts.forEach(acc => {
//         acc.contacts.forEach(c => {
//           accountEmailList.push({
//             accountId: acc.accountId,
//             accountName: acc.accountName,
//             email: c.email
//           });
//         });
//       });

//       if (!formattedAccounts.length) continue;

//       const getBodyFromPayload = (payload) => {
//         if (payload.parts) {
//           for (const part of payload.parts) {
//             if (part.mimeType === 'text/html' && part.body?.data) {
//               return Buffer.from(part.body.data, 'base64').toString('utf-8');
//             }
//             if (part.mimeType === 'text/plain' && part.body?.data) {
//               return Buffer.from(part.body.data, 'base64').toString('utf-8');
//             }
//           }
//         } else if (payload.body?.data) {
//           return Buffer.from(payload.body.data, 'base64').toString('utf-8');
//         }
//         return '';
//       };

//       const attachments = await getAttachmentsFromPayload(
//         gmail,
//         msg.id,
//         fullMsg.data.payload
//       );

//       filteredMessageDetails.push({
//         messageId: msg.id,
//         subject,
//         from,
//         body: getBodyFromPayload(fullMsg.data.payload),
//         attachments,
//         // accountEmailList // include the mapping info if you want
//       });
//     }

//     // ---------------------------
//     // Logs
//     // ---------------------------
//     console.log("List of emails & accountIds with canEmailSync=true:");
//     console.log(JSON.stringify(accountEmailList, null, 2));

//     // ---------------------------
//     // Save filtered emails to database
//     // ---------------------------
//     // if (filteredMessageDetails.length > 0) {
//     //   try {
//     //     await EmailMessage.insertMany(filteredMessageDetails.map(msg => ({
//     //       messageId: msg.messageId,
//     //       subject: msg.subject,
//     //       from: msg.from,
//     //       body: msg.body,
//     //       attachments: msg.attachments,
//     //       accountEmailList: msg.accountEmailList,
//     //       read: false,
//     //       archived: type === 'archived' ? true : false
//     //     })));
//     //     console.log("Filtered messages saved to database.");
//     //   } catch (dbErr) {
//     //     console.error("Error saving filtered messages:", dbErr);
//     //   }
//     // }
//     // Save all filtered messages to database with account info
// if (filteredMessageDetails.length > 0) {
//   try {
//     const emailDocs = [];

//     for (const msg of filteredMessageDetails) {
//       // Find all accounts/contacts for this email
//       const matchingAccounts = accountEmailList.filter(
//         ae => extractEmail(msg.from) === ae.email
//       );

//       // Save one document per account-contact
//       matchingAccounts.forEach(acc => {
//         emailDocs.push({
//           messageId: msg.messageId,
//           accountId: acc.accountId,
//           accountName: acc.accountName,
//           contactEmail: acc.email,
//           subject: msg.subject,
//           from: msg.from,
//           body: msg.body,
//           attachments: msg.attachments,
//           read: false,
//           archived: false,
//         });
//       });
//     }

//     if (emailDocs.length > 0) {
//       await EmailMessage.insertMany(emailDocs);
//       console.log("Filtered messages saved to database with account info.");
//     }
//   } catch (dbErr) {
//     console.error("Error saving filtered messages:", dbErr);
//   }
// }

//     // ---------------------------
//     // Send response once
//     // ---------------------------
//     res.json({ emails: filteredMessageDetails });

//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ error: 'Internal server error' });
//   }
// });
// router.get('/login-with-token/:email', async (req, res) => {
//   try {
//     const { type = 'active' } = req.query;

//     const user = await User.findOne({ email: req.params.email });
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const oAuth2Client = new google.auth.OAuth2(
//       process.env.CLIENT_ID,
//       process.env.CLIENT_SECRET,
//       process.env.REDIRECT_URI
//     );
//     oAuth2Client.setCredentials({ refresh_token: user.refresh_token });
//     const { token } = await oAuth2Client.getAccessToken();
//     oAuth2Client.setCredentials({ access_token: token });

//     const gmail = google.gmail({ version: 'v1', auth: oAuth2Client });
//     const q = type === 'archived' ? '-label:INBOX -label:TRASH' : 'label:INBOX';

//     const messageListResponse = await gmail.users.messages.list({
//       userId: 'me',
//       q,
//       maxResults: 5,
//     });

//     const messages = messageListResponse.data.messages || [];

//     const getAttachmentsFromPayload = async (gmail, messageId, payload) => {
//       const attachments = [];
//       const walkParts = async (parts = []) => {
//         for (const part of parts) {
//           if (part.filename && part.body?.attachmentId) {
//             const attachment = await gmail.users.messages.attachments.get({
//               userId: "me",
//               messageId,
//               id: part.body.attachmentId,
//             });
//             attachments.push({
//               filename: part.filename,
//               mimeType: part.mimeType,
//               data: attachment.data.data,
//               attachmentId: part.body.attachmentId,
//             });
//           }
//           if (part.parts) await walkParts(part.parts);
//         }
//       };
//       await walkParts(payload.parts);
//       return attachments;
//     };

//     // ---------------------------
//     // CONTACT EMAILS
//     // ---------------------------
//     const contacts = await Contact.find({}, { email: 1, _id: 0 });
//     const contactEmails = contacts
//       .map(c => (c.email || '').toLowerCase().trim())
//       .filter(Boolean);

//     const extractEmail = (fromHeader) => {
//       if (!fromHeader) return '';
//       const match = fromHeader.match(/<(.*)>/);
//       return (match ? match[1] : fromHeader).toLowerCase().trim();
//     };

//     // ---------------------------
//     // Prepare filtered emails & account-email list
//     // ---------------------------
//     const filteredMessageDetails = [];
//     const accountEmailList = [];

//     for (const msg of messages) {
//       const fullMsg = await gmail.users.messages.get({
//         userId: 'me',
//         id: msg.id,
//         format: 'full',
//       });

//       const headers = fullMsg.data.payload.headers;
//       const subject = headers.find(h => h.name === 'Subject')?.value || '(No Subject)';
//       const from = headers.find(h => h.name === 'From')?.value || '(No Sender)';
//       const senderEmail = extractEmail(from);

//       if (!contactEmails.includes(senderEmail)) continue;

//       const contact = await Contact.findOne({ email: senderEmail });
//       if (!contact) continue;

//       const associatedAccountIds = contact.accountIds || [];
//       if (!associatedAccountIds.length) continue;

//       // Fetch accounts & populate contacts
//       const accounts = await Account.find({
//         _id: { $in: associatedAccountIds }
//       })
//         .select("_id accountName contacts")
//         .populate({
//           path: "contacts.contact",
//           select: "_id firstName lastName email phone",
//           model: "Contact"
//         });

//       // Filter only contacts with canEmailSync = true
//       const formattedAccounts = accounts.map(acc => ({
//         accountId: acc._id,
//         accountName: acc.accountName,
//         contacts: acc.contacts
//           .filter(c => c.canEmailSync)
//           .map(c => ({
//             ...c.contact.toObject(),
//             canLogin: c.canLogin,
//             canNotify: c.canNotify,
//             canEmailSync: c.canEmailSync
//           }))
//       })).filter(acc => acc.contacts.length > 0);

//       // Collect accountId + accountName + email for contacts with canEmailSync=true
//       formattedAccounts.forEach(acc => {
//         acc.contacts.forEach(c => {
//           accountEmailList.push({
//             accountId: acc.accountId,
//             accountName: acc.accountName,
//             email: c.email
//           });
//         });
//       });

//       // Skip email if no contact has canEmailSync
//       if (!formattedAccounts.length) continue;

//       const getBodyFromPayload = (payload) => {
//         if (payload.parts) {
//           for (const part of payload.parts) {
//             if (part.mimeType === 'text/html' && part.body?.data) {
//               return Buffer.from(part.body.data, 'base64').toString('utf-8');
//             }
//             if (part.mimeType === 'text/plain' && part.body?.data) {
//               return Buffer.from(part.body.data, 'base64').toString('utf-8');
//             }
//           }
//         } else if (payload.body?.data) {
//           return Buffer.from(payload.body.data, 'base64').toString('utf-8');
//         }
//         return '';
//       };

//       const attachments = await getAttachmentsFromPayload(
//         gmail,
//         msg.id,
//         fullMsg.data.payload
//       );

//       filteredMessageDetails.push({
//         id: msg.id,
//         subject,
//         from,
//         body: getBodyFromPayload(fullMsg.data.payload),
//         attachments,
//       });
//     }

//     // ---------------------------
//     // Logs
//     // ---------------------------
//     console.log("List of emails & accountIds with canEmailSync=true:");
//     console.log(JSON.stringify(accountEmailList, null, 2));

//     // ---------------------------
//     // Send response once
//     // ---------------------------
//     // res.json({ emails: filteredMessageDetails });
// // Save all filtered messages to database
// if (filteredMessageDetails.length > 0) {
//   try {
//     // Option 1: Insert many at once
//     await EmailMessage.insertMany(filteredMessageDetails.map(msg => ({
//       messageId: msg.id,
//       subject: msg.subject,
//       from: msg.from,
//       body: msg.body,
//       attachments: msg.attachments
//     })));

//     console.log("Filtered messages saved to database.");
//   } catch (dbErr) {
//     console.error("Error saving filtered messages:", dbErr);
//   }
// }

//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ error: 'Internal server error' });
//   }
// });

// ---------------------------------------------------
//  MAIN SYNC FUNCTION (reusable)
// ---------------------------------------------------

const syncLocks = new Map();
// async function syncEmailsForUser(email) {

//   // 1️⃣ Find user
//   const user = await User.findOne({ email });
//   if (!user) {
//     console.log("User not found:", email);
//     return;
//   }

//   // 2️⃣ OAuth setup
//   const oAuth2Client = new google.auth.OAuth2(
//     process.env.CLIENT_ID,
//     process.env.CLIENT_SECRET,
//     process.env.REDIRECT_URI
//   );

//   oAuth2Client.setCredentials({ refresh_token: user.refresh_token });

//   const { token } = await oAuth2Client.getAccessToken();
//   oAuth2Client.setCredentials({ access_token: token });

//   const gmail = google.gmail({ version: "v1", auth: oAuth2Client });

//   // 3️⃣ Fetch threads (NOT just messages)
//   const threadList = await gmail.users.threads.list({
//     userId: "me",
//     q: "in:anywhere",
//     maxResults: 20,
//   });

//   const threads = threadList.data.threads || [];
//   console.log("Threads fetched:", threads.length);

//   // 4️⃣ Load contacts
//   const contacts = await Contact.find({}, { email: 1 });
//   const contactEmails = contacts
//     .map(c => (c.email || "").toLowerCase().trim())
//     .filter(Boolean);

//   const extractEmail = (fromHeader) => {
//     if (!fromHeader) return "";
//     const match = fromHeader.match(/<(.*)>/);
//     return (match ? match[1] : fromHeader).toLowerCase().trim();
//   };

//   const getBodyFromPayload = (payload) => {
//     if (payload.parts) {
//       for (const part of payload.parts) {
//         if (part.body?.data) {
//           return Buffer.from(part.body.data, "base64").toString("utf8");
//         }
//       }
//     }
//     if (payload.body?.data) {
//       return Buffer.from(payload.body.data, "base64").toString("utf8");
//     }
//     return "";
//   };

//   const emailDocs = [];

//   // 5️⃣ Process each thread
//   for (const thread of threads) {

//     const fullThread = await gmail.users.threads.get({
//       userId: "me",
//       id: thread.id,
//     });

//     const messages = fullThread.data.messages || [];

//     for (const msg of messages) {

//       const headers = msg.payload.headers;

//       const subject = headers.find(h => h.name === "Subject")?.value || "(No Subject)";
//       const from = headers.find(h => h.name === "From")?.value || "(No Sender)";
//       const senderEmail = extractEmail(from);

//       // Only process known contacts
//       if (!contactEmails.includes(senderEmail)) continue;

//       const contact = await Contact.findOne({ email: senderEmail });
//       if (!contact) continue;

//       const accountIds = contact.accountIds || [];
//       if (!accountIds.length) continue;

//       const accounts = await Account.find({ _id: { $in: accountIds } })
//         .select("_id accountName contacts")
//         .populate("contacts.contact");

//       const formattedAccounts = accounts
//         .map(acc => ({
//           accountId: acc._id,
//           accountName: acc.accountName,
//           contacts: acc.contacts.filter(c => c.canEmailSync)
//         }))
//         .filter(acc => acc.contacts.length > 0);

//       if (!formattedAccounts.length) continue;

//       const body = getBodyFromPayload(msg.payload);

//       formattedAccounts.forEach(acc => {
//         acc.contacts.forEach(c => {
//           emailDocs.push({
//             messageId: msg.id,              // UNIQUE per email
//             threadId: thread.id,           // SAME for conversation
//             accountId: acc.accountId,
//             accountName: acc.accountName,
//             contactEmail: c.contact.email,
//             subject,
//             from,
//             body,
//             attachments: [],
//             read: false,
//             archived: false,
//           });
//         });
//       });
//     }
//   }

//   console.log("Prepared emails:", emailDocs.length);

//   // 6️⃣ Save safely (duplicate-proof)
//   if (emailDocs.length > 0) {

//     const bulkOps = emailDocs.map(doc => ({
//       updateOne: {
//         filter: { messageId: doc.messageId },
//         update: { $setOnInsert: doc },
//         upsert: true
//       }
//     }));

//     await EmailMessage.bulkWrite(bulkOps, { ordered: false });

//     console.log("✅ Emails synced successfully");
//   } else {
//     console.log("No new emails found");
//   }
// }

// async function syncEmailsForUser(email, type = "active") {

//   // 1️⃣ Find user
//   const user = await User.findOne({ email });
//   if (!user) {
//     console.log("User not found:", email);
//     return;
//   }

//   // 2️⃣ Setup OAuth client
//   const oAuth2Client = new google.auth.OAuth2(
//     process.env.CLIENT_ID,
//     process.env.CLIENT_SECRET,
//     process.env.REDIRECT_URI
//   );

//   oAuth2Client.setCredentials({ refresh_token: user.refresh_token });

//   // 3️⃣ Get access token
//   const { token } = await oAuth2Client.getAccessToken();
//   oAuth2Client.setCredentials({ access_token: token });

//   const gmail = google.gmail({ version: "v1", auth: oAuth2Client });

//   // 4️⃣ Gmail query based on type
//   // const q = type === "archived"
//   //   ? "-label:INBOX -label:TRASH"
//   //   : "label:INBOX";
//   const q = "in:anywhere";

//   // 5️⃣ List messages
//   const messageListResponse = await gmail.users.messages.list({
//     userId: "me",
//     q,
//     maxResults: 10,
//   });

//   const messages = messageListResponse.data.messages || [];
// console.log("messages fetched:", messages);
//   // 6️⃣ helper extract email
//   const extractEmail = (fromHeader) => {
//     if (!fromHeader) return "";
//     const match = fromHeader.match(/<(.*)>/);
//     return (match ? match[1] : fromHeader).toLowerCase().trim();
//   };

//   // 7️⃣ Attachment extractor
//   const getAttachmentsFromPayload = async (gmail, messageId, payload) => {
//     const attachments = [];

//     const walkParts = async (parts = []) => {
//       for (const part of parts) {

//         if (part.filename && part.body?.attachmentId) {
//           const attachment = await gmail.users.messages.attachments.get({
//             userId: "me",
//             messageId,
//             id: part.body.attachmentId,
//           });

//           attachments.push({
//             filename: part.filename,
//             mimeType: part.mimeType,
//             data: attachment.data.data,
//             attachmentId: part.body.attachmentId,
//           });
//         }

//         if (part.parts) await walkParts(part.parts);
//       }
//     };

//     await walkParts(payload.parts || []);
//     return attachments;
//   };

//   // 8️⃣ Load all contact emails
//   const contacts = await Contact.find({}, { email: 1 });
//   const contactEmails = contacts
//     .map(c => (c.email || "").toLowerCase().trim())
//     .filter(Boolean);

//   const filteredMessageDetails = [];
//   const accountEmailList = [];

//   // ---------------------------------------------------
//   //  PROCESS EACH EMAIL MESSAGE
//   // ---------------------------------------------------
//   for (const msg of messages) {

//     // Full message
//     const fullMsg = await gmail.users.messages.get({
//       userId: "me",
//       id: msg.id,
//       format: "full",
//     });

//     const headers = fullMsg.data.payload.headers;

//     const subject = headers.find(h => h.name === "Subject")?.value || "(No Subject)";
//     const from = headers.find(h => h.name === "From")?.value || "(No Sender)";
//     const senderEmail = extractEmail(from);

//     // skip non-contact emails
//     if (!contactEmails.includes(senderEmail)) continue;

//     // find contact
//     const contact = await Contact.findOne({ email: senderEmail });
//     if (!contact) continue;

//     // related accounts
//     const accountIds = contact.accountIds || [];
//     if (!accountIds.length) continue;

//     // fetch account data
//     const accounts = await Account.find({
//       _id: { $in: accountIds }
//     })
//       .select("_id accountName contacts")
//       .populate({
//         path: "contacts.contact",
//         select: "_id firstName lastName email phone",
//         model: "Contact",
//       });

//     // filter accounts where canEmailSync true
//     const formattedAccounts = accounts.map(acc => ({
//       accountId: acc._id,
//       accountName: acc.accountName,
//       contacts: acc.contacts
//         .filter(c => c.canEmailSync)
//         .map(c => ({
//           ...c.contact.toObject(),
//           canLogin: c.canLogin,
//           canNotify: c.canNotify,
//           canEmailSync: c.canEmailSync
//         }))
//     })).filter(acc => acc.contacts.length > 0);

//     formattedAccounts.forEach(acc => {
//       acc.contacts.forEach(c => {
//         accountEmailList.push({
//           accountId: acc.accountId,
//           accountName: acc.accountName,
//           email: c.email
//         });
//       });
//     });

//     if (!formattedAccounts.length) continue;

//     // extract body
//     const getBodyFromPayload = (payload) => {
//       if (payload.parts) {
//         for (const part of payload.parts) {

//           if (part.mimeType === "text/html" && part.body?.data)
//             return Buffer.from(part.body.data, "base64").toString("utf8");

//           if (part.mimeType === "text/plain" && part.body?.data)
//             return Buffer.from(part.body.data, "base64").toString("utf8");
//         }
//       }

//       if (payload.body?.data)
//         return Buffer.from(payload.body.data, "base64").toString("utf8");

//       return "";
//     };

//     const attachments = await getAttachmentsFromPayload(
//       gmail,
//       msg.id,
//       fullMsg.data.payload
//     );

//     filteredMessageDetails.push({
//       messageId: msg.id,
//         threadId: fullMsg.data.threadId,
//       subject,
//       from,
//       body: getBodyFromPayload(fullMsg.data.payload),
//       attachments
//     });
//   }
// // console.log("Message:", msg.id, "Thread:", fullMsg.data.threadId);

// console.log("Filtered messages to process:", filteredMessageDetails);
//   // ---------------------------------------------------
//   //  SAVE — DUPLICATE PROTECTED BY messageId
//   // ---------------------------------------------------
//   if (filteredMessageDetails.length > 0) {

//     const emailDocs = [];

//     for (const msg of filteredMessageDetails) {

//       const exists = await EmailMessage.exists({
//         messageId: msg.messageId
//       });

//       if (exists) {
//         console.log(`Skipping duplicate messageId: ${msg.messageId}`);
//         continue;
//       }

//       const sender = extractEmail(msg.from);

//       const matches = accountEmailList.filter(a => a.email === sender);

//       matches.forEach(acc => {
//         emailDocs.push({
//           messageId: msg.messageId,
//           accountId: acc.accountId,
//           threadId: msg.threadId,
//           accountName: acc.accountName,
//           contactEmail: acc.email,
//           subject: msg.subject,
//           from: msg.from,
//           body: msg.body,
//           attachments: msg.attachments,
//           read: false,
//           archived: false,
//         });
//       });
//     }

//     if (emailDocs.length > 0) {
//      //// await EmailMessage.insertMany(emailDocs);
//      const bulkOps = emailDocs.map(doc => ({
//   updateOne: {
//     filter: { messageId: doc.messageId },
//     update: { $setOnInsert: doc },
//     upsert: true
//   }
// }));

// await EmailMessage.bulkWrite(bulkOps, { ordered: false });

//       console.log("Saved new emails to DB");
//     } else {
//       console.log("No new messages to save (all duplicates)");
//     }
//   }
// }
// key = email, value = boolean
async function syncEmailsForUser(email) {
  const user = await User.findOne({ email });
  if (!user) return;

  const userEmail = user.email.toLowerCase();

  const oAuth2Client = new google.auth.OAuth2(
    process.env.CLIENT_ID,
    process.env.CLIENT_SECRET,
    process.env.REDIRECT_URI
  );

  oAuth2Client.setCredentials({ refresh_token: user.refresh_token });
  const { token } = await oAuth2Client.getAccessToken();
  oAuth2Client.setCredentials({ access_token: token });

  const gmail = google.gmail({ version: "v1", auth: oAuth2Client });

  const threadList = await gmail.users.threads.list({
    userId: "me",
    q: "in:anywhere",

    maxResults: 250,
  });

  const threads = threadList.data.threads || [];
//console.log("threads list gmail",threads )
  const contacts = await Contact.find({}, { email: 1 });
  const contactEmails = contacts
    .map((c) => c.email?.toLowerCase().trim())
    .filter(Boolean);
console.log("contactEmails",contactEmails)

  const extractEmail = (fromHeader = "") => {
    const match = fromHeader.match(/<(.*)>/);
    return (match ? match[1] : fromHeader).toLowerCase().trim();
  };

  const extractToEmails = (headers) => {
    const toHeader = headers.find((h) => h.name === "To")?.value || "";
    return (
      toHeader.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || []
    ).map((e) => e.toLowerCase().trim());
  };

  const getBodyFromPayload = (payload) => {
    if (!payload) return "";
    if (payload.body?.data)
      return Buffer.from(payload.body.data, "base64").toString("utf8");
    if (payload.parts)
      for (const part of payload.parts) {
        const body = getBodyFromPayload(part);
        if (body) return body;
      }
    return "";
  };
const extractAccountIdFromSubject = (subject = "") => {
  const match = subject.match(/^#([a-fA-F0-9]{24})/);
  return match ? match[1] : null;
};
const isAllowedFolder = (labelIds = []) => {
  return (
    labelIds.includes("INBOX") ||
    labelIds.includes("SENT") ||
    labelIds.includes("SPAM")
  );
};

const getFolderFromLabels = (labelIds = []) => {
  if (labelIds.includes("SENT")) return "sent";
  if (labelIds.includes("INBOX")) return "inbox";
  if (labelIds.includes("SPAM")) return "spam";
  return null;
};
  const emailDocs = [];

  for (const thread of threads) {
    const fullThread = await gmail.users.threads.get({
      userId: "me",
      id: thread.id,
    });

    for (const msg of fullThread.data.messages || []) {

        const labelIds = msg.labelIds || [];

      // ✅ Folder filter
      if (!isAllowedFolder(labelIds)) continue;
      const headers = msg.payload.headers;

      const subject =
        headers.find((h) => h.name === "Subject")?.value || "(No Subject)";
      const from =
        headers.find((h) => h.name === "From")?.value || "(No Sender)";
      const senderEmail = extractEmail(from);
      const toEmails = extractToEmails(headers);

      const isFromContact = contactEmails.includes(senderEmail);
      const isToContact = toEmails.some((e) => contactEmails.includes(e));
      const isFromUser = senderEmail === userEmail;

      // ✅ NEW: subject-based Account mapping
      const accountIdFromSubject = extractAccountIdFromSubject(subject);
      const forcedAccount = accountIdFromSubject
        ? await Account.findById(accountIdFromSubject)
        : null;

      if (!forcedAccount && !isFromContact && !isToContact && !isFromUser) {
        continue;
      }

      let accounts = [];

      // 🔥 SUBJECT-BASED PATH
      if (forcedAccount) {
        accounts = [forcedAccount];
      }
      // 🔁 EXISTING LOGIC (UNCHANGED)
      else {
        let contact;
        if (senderEmail === userEmail) {
          const matchedTo = toEmails.find((e) =>
            contactEmails.includes(e)
          );
          if (!matchedTo) continue;
          contact = await Contact.findOne({ email: matchedTo });
        } else {
          contact = await Contact.findOne({ email: senderEmail });
        }

        if (!contact) continue;

        const accountIds = contact.accountIds || [];
        if (!accountIds.length) continue;

        accounts = await Account.find({ _id: { $in: accountIds } })
          .select("_id accountName contacts")
          .populate("contacts.contact");
      }

      const formattedAccounts = accounts.map((acc) => ({
        accountId: acc._id,
        accountName: acc.accountName,
        contacts: forcedAccount
          ? []
          : acc.contacts.filter((c) => c.canEmailSync),
      }));

      const body = getBodyFromPayload(msg.payload);
   const folder = getFolderFromLabels(labelIds);
      formattedAccounts.forEach((acc) => {
        if (forcedAccount) {
          emailDocs.push({
            messageId: msg.id,
            threadId: thread.id,
            accountId: acc.accountId,
            accountName: acc.accountName,
            subject,
            from,
            to: toEmails,
            body,
            read: false,
            archived: false,
          });
        } else {
          acc.contacts.forEach((c) => {
            emailDocs.push({
              messageId: msg.id,
              threadId: thread.id,
              accountId: acc.accountId,
              accountName: acc.accountName,
              contactEmail: c.contact.email,
              subject,
              from,
              to: toEmails,
              
              body,
               direction: folder,
              read: false,
              archived: false,
            });
          });
        }
      });
    }
  }

  if (emailDocs.length) {
    await EmailMessage.bulkWrite(
      emailDocs.map((doc) => ({
        updateOne: {
          filter: { messageId: doc.messageId },
          update: { $setOnInsert: doc },
          upsert: true,
        },
      })),
      { ordered: false }
    );
  }

  const profile = await gmail.users.getProfile({ userId: "me" });
  await GmailSyncState.findOneAndUpdate(
    { email },
    { lastHistoryId: profile.data.historyId, updatedAt: new Date() },
    { upsert: true }
  );
}

// async function syncEmailsForUser(email) {
//   // 1️⃣ Find user
//   const user = await User.findOne({ email });
//   console.log("Syncing emails for user:", email);
//   if (!user) {
//     console.log("User not found:", email);
//     return;
//   }

//   const userEmail = user.email.toLowerCase(); // ✅ Added

//   // 2️⃣ OAuth setup
//   const oAuth2Client = new google.auth.OAuth2(
//     process.env.CLIENT_ID,
//     process.env.CLIENT_SECRET,
//     process.env.REDIRECT_URI,
//   );

//   oAuth2Client.setCredentials({ refresh_token: user.refresh_token });

//   const { token } = await oAuth2Client.getAccessToken();
//   oAuth2Client.setCredentials({ access_token: token });

//   const gmail = google.gmail({ version: "v1", auth: oAuth2Client });

//   // 3️⃣ Fetch threads
//   const threadList = await gmail.users.threads.list({
//     userId: "me",
//     q: "in:anywhere",
//     maxResults: 30,
//   });

//   const threads = threadList.data.threads || [];
//   console.log("Threads fetched:", threads.length);

//   // 4️⃣ Load contacts
//   const contacts = await Contact.find({}, { email: 1 });
  
//   const contactEmails = contacts
//     .map((c) => (c.email || "").toLowerCase().trim())
//     .filter(Boolean);



 

  





//   const extractEmail = (fromHeader) => {
//     if (!fromHeader) return "";
//     const match = fromHeader.match(/<(.*)>/);
//     return (match ? match[1] : fromHeader).toLowerCase().trim();
//   };
//   //   const extractToEmail = (headers) => {
//   //   const toHeader = headers.find(h => h.name === "To")?.value || "";
//   //   const match = toHeader.match(/<(.*)>/);
//   //   return (match ? match[1] : toHeader).toLowerCase().trim();
//   // };
//   const extractToEmails = (headers) => {
//     const toHeader = headers.find((h) => h.name === "To")?.value || "";

//     // Match all email addresses
//     const matches = toHeader.match(
//       /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
//     );

//     return matches ? matches.map((e) => e.toLowerCase().trim()) : [];
//   };

//   const extractAttachments = async (gmail, messageId, payload) => {
//     const attachments = [];

//     const parts = payload.parts || [];

//     for (const part of parts) {
//       if (part.filename && part.body?.attachmentId) {
//         const attach = await gmail.users.messages.attachments.get({
//           userId: "me",
//           messageId,
//           id: part.body.attachmentId,
//         });

//         const fileData = attach.data.data;
//         const buffer = Buffer.from(fileData, "base64");

//         attachments.push({
//           filename: part.filename,
//           mimeType: part.mimeType,
//           size: buffer.length,
//           data: buffer.toString("base64"), // store as base64
//         });
//       }
//     }

//     return attachments;
//   };

//   const getBodyFromPayload = (payload) => {
//     if (!payload) return "";

//     // If this part contains text
//     if (payload.mimeType === "text/plain" || payload.mimeType === "text/html") {
//       if (payload.body?.data) {
//         return Buffer.from(payload.body.data, "base64").toString("utf8");
//       }
//     }

//     // If this part has nested parts (attachments, alternatives, etc.)
//     if (payload.parts && payload.parts.length) {
//       for (const part of payload.parts) {
//         const result = getBodyFromPayload(part);
//         if (result) return result; // stop when body found
//       }
//     }

//     return "";
//   };

//   const emailDocs = [];

//   // 5️⃣ Process each thread
//   for (const thread of threads) {
//     const fullThread = await gmail.users.threads.get({
//       userId: "me",
//       id: thread.id,
//     });

//     const messages = fullThread.data.messages || [];

//     for (const msg of messages) {
//       const headers = msg.payload.headers;

//       const subject =
//         headers.find((h) => h.name === "Subject")?.value || "(No Subject)";
//       const from =
//         headers.find((h) => h.name === "From")?.value || "(No Sender)";
//       const senderEmail = extractEmail(from);
//       // const toEmail = extractToEmail(headers);
//       const toEmails = extractToEmails(headers);

//       const isToContact = toEmails.some((e) => contactEmails.includes(e));

//       const isFromContact = contactEmails.includes(senderEmail);
//       // const isToContact = contactEmails.includes(toEmail);
//       const isFromUser = senderEmail === userEmail;

//       if (!isFromContact && !isToContact && !isFromUser) {
//         continue;
//       }

//       // ✅ CHANGED: Allow contact emails OR your own replies
//       // if (
//       //   !contactEmails.includes(senderEmail) &&
//       //   senderEmail !== userEmail
//       // ) {
//       //   continue;
//       // }

//       // ✅ CHANGED: Map replies to original contact
//       // let contact;

//       // if (senderEmail === userEmail) {
//       //   const originalMsg = messages.find(m => {
//       //     const h = m.payload.headers.find(h => h.name === "From");
//       //     const fromEmail = extractEmail(h?.value || "");
//       //     return contactEmails.includes(fromEmail);
//       //   });

//       //   if (!originalMsg) continue;

//       //   const originalFrom = extractEmail(
//       //     originalMsg.payload.headers.find(h => h.name === "From")?.value || ""
//       //   );

//       //   contact = await Contact.findOne({ email: originalFrom });
//       // } else {
//       //   contact = await Contact.findOne({ email: senderEmail });
//       // }
//       let contact;

//       // if (senderEmail === userEmail) {
//       //   // Sent mail → map using TO
//       //   contact = await Contact.findOne({ email: toEmail });
//       // }
//       if (senderEmail === userEmail) {
//         const matchedTo = toEmails.find((e) => contactEmails.includes(e));
//         if (!matchedTo) continue;

//         contact = await Contact.findOne({ email: matchedTo });
//       } else {
//         // Received mail → map using FROM
//         contact = await Contact.findOne({ email: senderEmail });
//       }

//       if (!contact) continue;

//       if (!contact) continue;

//       const accountIds = contact.accountIds || [];
//       if (!accountIds.length) continue;

//       const accounts = await Account.find({ _id: { $in: accountIds } })
//         .select("_id accountName contacts")
//         .populate("contacts.contact");

//       const formattedAccounts = accounts
//         .map((acc) => ({
//           accountId: acc._id,
//           accountName: acc.accountName,
//           contacts: acc.contacts.filter((c) => c.canEmailSync),
//         }))
//         .filter((acc) => acc.contacts.length > 0);

//       if (!formattedAccounts.length) continue;

//       // const body = getBodyFromPayload(msg.payload);
//       const body = getBodyFromPayload(msg.payload);
//       const attachments = await extractAttachments(gmail, msg.id, msg.payload);
//       const getFolderFromLabels = (labelIds = []) => {
//         if (labelIds.includes("SENT")) return "sent";
//         if (labelIds.includes("INBOX")) return "inbox";
//         if (labelIds.includes("TRASH")) return "trash";
//         if (labelIds.includes("SPAM")) return "spam";
//         if (labelIds.includes("DRAFT")) return "draft";
//         return "all";
//       };

//       const labelIds = msg.labelIds || [];
//       const folder = getFolderFromLabels(labelIds);

//       formattedAccounts.forEach((acc) => {
//         acc.contacts.forEach((c) => {
//           emailDocs.push({
//             messageId: msg.id,
//             threadId: thread.id,
//             accountId: acc.accountId,
//             accountName: acc.accountName,
//             contactEmail: c.contact.email,
//             subject,
//             from,
//             to: toEmails,
//             body,
//             direction: folder,
//             attachments,
//             read: false,
//             archived: false,
//           });
//         });
//       });
//     }
//   }

//   console.log("Prepared emails:", emailDocs.length);

//   // 6️⃣ Save safely
//   if (emailDocs.length > 0) {
//     const bulkOps = emailDocs.map((doc) => ({
//       updateOne: {
//         filter: { messageId: doc.messageId },
//         update: { $setOnInsert: doc },
//         upsert: true,
//       },
//     }));

//     await EmailMessage.bulkWrite(bulkOps, { ordered: false });

//     console.log("✅ Emails synced successfully");
//     const profile = await gmail.users.getProfile({ userId: "me" });

//     await GmailSyncState.findOneAndUpdate(
//       { email },
//       {
//         lastHistoryId: profile.data.historyId,
//         updatedAt: new Date(),
//       },
//       { upsert: true },
//     );

//     console.log("📌 Initial historyId saved in GmailSyncState for:", email);

//     console.log("📌 Initial historyId saved for:", email);
//   } else {
//     console.log("No new emails found");
//   }
// }

async function runSyncWithLock(email, type = "active") {
  if (syncLocks.get(email)) {
    console.log("🔁 Sync already in progress for", email);
    return { alreadyRunning: true };
  }

  syncLocks.set(email, true);
  console.log("🚀 Sync started for", email);

  try {
    await syncEmailsForUser(email, type);
    console.log("✅ Sync completed for", email);
    return { success: true };
  } catch (err) {
    console.error("❌ Sync failed for", email, err);
    throw err;
  } finally {
    syncLocks.delete(email);
    console.log("🔓 Lock released for", email);
  }
}

const GmailSyncSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  lastHistoryId: { type: String },
  updatedAt: { type: Date, default: Date.now },
});

const GmailSyncState =
  mongoose.models.GmailSyncState ||
  mongoose.model("GmailSyncState", GmailSyncSchema);
//auto fecting emails incrementally
// async function syncEmailsIncremental(email) {
//   console.log("🚀 Incremental sync started for:", email);

//   // 1️⃣ Find user (ONLY for OAuth)
//   const user = await User.findOne({ email });
//   if (!user) {
//     console.log("❌ User not found:", email);
//     return;
//   }

//   // 2️⃣ Read historyId from GmailSyncState (FIXED)
//   const syncState = await GmailSyncState.findOne({ email });

//   if (!syncState || !syncState.lastHistoryId) {
//     console.log(
//       "⚠️ No historyId found in GmailSyncState. Run full sync first.",
//     );
//     return;
//   }

//   console.log("📌 Using historyId:", syncState.lastHistoryId);

//   const userEmail = user.email.toLowerCase();

//   // 3️⃣ OAuth setup
//   const oAuth2Client = new google.auth.OAuth2(
//     process.env.CLIENT_ID,
//     process.env.CLIENT_SECRET,
//     process.env.REDIRECT_URI,
//   );

//   oAuth2Client.setCredentials({ refresh_token: user.refresh_token });

//   const { token } = await oAuth2Client.getAccessToken();
//   oAuth2Client.setCredentials({ access_token: token });

//   const gmail = google.gmail({ version: "v1", auth: oAuth2Client });

//   // 4️⃣ Fetch only NEW changes (FIXED startHistoryId)
//   const historyRes = await gmail.users.history.list({
//     userId: "me",
//     startHistoryId: syncState.lastHistoryId,
//     historyTypes: ["messageAdded"],
//   });

//   const history = historyRes.data.history || [];
//   console.log("📨 New history events found:", history.length);

//   if (!history.length) {
//     console.log("📭 No new emails for:", email);
//     return;
//   }

//   // 5️⃣ Load contacts
//   // const contacts = await Contact.find({}, { email: 1 });
//   // const contactEmails = contacts
//   //   .map((c) => (c.email || "").toLowerCase().trim())
//   //   .filter(Boolean);
//   // 4️⃣ Load contacts
//   const contacts = await Contact.find({}, { email: 1 });
//   const Users =  await User.find({}, { email: 1 }); // ✅ Added
//   const contactEmails = contacts
//     .map((c) => (c.email || "").toLowerCase().trim())
//     .filter(Boolean);



//   const extractEmail = (fromHeader) => {
//     if (!fromHeader) return "";
//     const match = fromHeader.match(/<(.*)>/);
//     return (match ? match[1] : fromHeader).toLowerCase().trim();
//   };

//   const getBodyFromPayload = (payload) => {
//     if (payload.parts) {
//       for (const part of payload.parts) {
//         if (part.body?.data) {
//           return Buffer.from(part.body.data, "base64").toString("utf8");
//         }
//       }
//     }
//     if (payload.body?.data) {
//       return Buffer.from(payload.body.data, "base64").toString("utf8");
//     }
//     return "";
//   };

//   const emailDocs = [];

//   // 6️⃣ Process only NEW messages
//   for (const h of history) {
//     const addedMessages = h.messagesAdded || [];

//     for (const item of addedMessages) {
//       const msgId = item.message.id;

//       const fullMsg = await gmail.users.messages.get({
//         userId: "me",
//         id: msgId,
//         format: "full",
//       });

//       const headers = fullMsg.data.payload.headers;

//       const subject =
//         headers.find((h) => h.name === "Subject")?.value || "(No Subject)";
//       const from =
//         headers.find((h) => h.name === "From")?.value || "(No Sender)";
//       const senderEmail = extractEmail(from);

//       if (!contactEmails.includes(senderEmail) && senderEmail !== userEmail) {
//         continue;
//       }

//       let contact;

//       if (senderEmail === userEmail) {
//         const thread = await gmail.users.threads.get({
//           userId: "me",
//           id: fullMsg.data.threadId,
//         });

//         const originalMsg = thread.data.messages.find((m) => {
//           const h = m.payload.headers.find((h) => h.name === "From");
//           const fromEmail = extractEmail(h?.value || "");
//           return contactEmails.includes(fromEmail);
//         });

//         if (!originalMsg) continue;

//         const originalFrom = extractEmail(
//           originalMsg.payload.headers.find((h) => h.name === "From")?.value ||
//             "",
//         );

//         contact = await Contact.findOne({ email: originalFrom });
//       } else {
//         contact = await Contact.findOne({ email: senderEmail });
//       }

//       if (!contact) continue;

//       const accountIds = contact.accountIds || [];
//       if (!accountIds.length) continue;

//       const accounts = await Account.find({ _id: { $in: accountIds } })
//         .select("_id accountName contacts")
//         .populate("contacts.contact");

//       const formattedAccounts = accounts
//         .map((acc) => ({
//           accountId: acc._id,
//           accountName: acc.accountName,
//           contacts: acc.contacts.filter((c) => c.canEmailSync),
//         }))
//         .filter((acc) => acc.contacts.length > 0);

//       if (!formattedAccounts.length) continue;

//       const body = getBodyFromPayload(fullMsg.data.payload);

//       formattedAccounts.forEach((acc) => {
//         acc.contacts.forEach((c) => {
//           emailDocs.push({
//             messageId: msgId,
//             threadId: fullMsg.data.threadId,
//             accountId: acc.accountId,
//             accountName: acc.accountName,
//             contactEmail: c.contact.email,
//             subject,
//             from,
//             body,
//             attachments: [],
//             read: false,
//             archived: false,
//           });
//         });
//       });
//     }
//   }

//   // 7️⃣ Save safely
//   if (emailDocs.length > 0) {
//     const bulkOps = emailDocs.map((doc) => ({
//       updateOne: {
//         filter: { messageId: doc.messageId },
//         update: { $setOnInsert: doc },
//         upsert: true,
//       },
//     }));

//     await EmailMessage.bulkWrite(bulkOps, { ordered: false });

//     console.log(`✅ ${emailDocs.length} new email(s) saved for ${email}`);
//   } else {
//     console.log("ℹ️ No valid emails to save after filtering.");
//   }

//   // 8️⃣ Update historyId in GmailSyncState (FIXED)
//   await GmailSyncState.findOneAndUpdate(
//     { email },
//     {
//       lastHistoryId: historyRes.data.historyId,
//       updatedAt: new Date(),
//     },
//   );

//   console.log("🔄 historyId updated successfully for:", email);
// }
async function syncEmailsIncremental(email) {
  const user = await User.findOne({ email });
  if (!user) return;

  const syncState = await GmailSyncState.findOne({ email });
  if (!syncState?.lastHistoryId) return;

  const userEmail = user.email.toLowerCase();

  const oAuth2Client = new google.auth.OAuth2(
    process.env.CLIENT_ID,
    process.env.CLIENT_SECRET,
    process.env.REDIRECT_URI
  );

  oAuth2Client.setCredentials({ refresh_token: user.refresh_token });
  const { token } = await oAuth2Client.getAccessToken();
  oAuth2Client.setCredentials({ access_token: token });

  const gmail = google.gmail({ version: "v1", auth: oAuth2Client });

  const historyRes = await gmail.users.history.list({
    userId: "me",
    startHistoryId: syncState.lastHistoryId,
    historyTypes: ["messageAdded"],
  });

  const contacts = await Contact.find({}, { email: 1 });
  const contactEmails = contacts.map((c) =>
    c.email?.toLowerCase().trim()
  );
const extractAccountIdFromSubject = (subject = "") => {
  const match = subject.match(/^#([a-fA-F0-9]{24})/);
  return match ? match[1] : null;
};
const isAllowedFolder = (labelIds = []) => {
  return (
    labelIds.includes("INBOX") ||
    labelIds.includes("SENT") ||
    labelIds.includes("SPAM")
  );
};

const getFolderFromLabels = (labelIds = []) => {
  if (labelIds.includes("SENT")) return "sent";
  if (labelIds.includes("INBOX")) return "inbox";
  if (labelIds.includes("SPAM")) return "spam";
  return null;
};
  for (const h of historyRes.data.history || []) {
    for (const item of h.messagesAdded || []) {
      // const msg = await gmail.users.messages.get({
      //   userId: "me",
      //   id: item.message.id,
      //   format: "full",
      // });
const msgRes = await gmail.users.messages.get({
        userId: "me",
        id: item.message.id,
        format: "full",
      });

      const msg = msgRes.data;
      const labelIds = msg.labelIds || [];
//console.log("msgRes ",msg )
      // ✅ Folder filter
      if (!isAllowedFolder(labelIds)) continue;
      const headers = msg.payload.headers;
      const subject =
        headers.find((h) => h.name === "Subject")?.value || "";
      const from =
        headers.find((h) => h.name === "From")?.value || "";
      const senderEmail = from.match(/<(.*)>/)
        ? RegExp.$1.toLowerCase()
        : from.toLowerCase();

      const accountIdFromSubject = extractAccountIdFromSubject(subject);
      const forcedAccount = accountIdFromSubject
        ? await Account.findById(accountIdFromSubject)
        : null;

      if (
        !forcedAccount &&
        !contactEmails.includes(senderEmail) &&
        senderEmail !== userEmail
      ) {
        continue;
      }

      const body = Buffer.from(
        msg.data.payload.body?.data || "",
        "base64"
      ).toString("utf8");
  const folder = getFolderFromLabels(labelIds);
      if (forcedAccount) {
        await EmailMessage.updateOne(
          { messageId: msg.data.id },
          {
            $setOnInsert: {
              messageId: msg.data.id,
              threadId: msg.data.threadId,
              accountId: forcedAccount._id,
              accountName: forcedAccount.accountName,
              subject,
              from,
              body,
               direction: folder,
              read: false,
              archived: false,
            },
          },
          { upsert: true }
        );
      }
    }
  }

  await GmailSyncState.updateOne(
    { email },
    {
      lastHistoryId: historyRes.data.historyId,
      updatedAt: new Date(),
    }
  );
}

setInterval(async () => {
  // await runSyncWithLock("janavijpatil0406@gmail.com");
  // await syncEmailsIncremental("janavijpatil0406@gmail.com");
  // await syncEmailsIncremental("support@snptaxandfinancials.com");
  // await runSyncWithLock("support@snptaxandfinancials.com");
  await syncEmailsIncremental("silpa@snptaxandfinancials.com");
  await runSyncWithLock("silpa@snptaxandfinancials.com");
}, 30000);

router.get("/login-with-token/:email", async (req, res) => {
  try {
    const result = await runSyncWithLock(
      req.params.email,
      req.query.type || "active",
    );

    if (result.alreadyRunning) {
      return res.status(429).json({
        message: "Sync already in progress. Please wait.",
      });
    }

    res.json({ message: "Sync completed successfully" });
  } catch (err) {
    console.error("Sync error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ---------------------------------------------------
//  ROUTE — CALLS THE FUNCTION
// ---------------------------------------------------
// router.get("/login-with-token/:email", async (req, res) => {
//   try {
//     await syncEmailsForUser(req.params.email, req.query.type || "active");
//     res.json({ message: "Sync completed successfully" });
//   } catch (err) {
//     console.error("Sync error:", err);
//     res.status(500).json({ error: "Internal server error" });
//   }
// });

router.get("/exists/:email", async (req, res) => {
  const user = await User.findOne({ email: req.params.email });
  res.json({ exists: !!user });
});

router.get("/attachment/:email/:messageId/:attachmentId", async (req, res) => {
  try {
    const { email, messageId, attachmentId } = req.params;

    const user = await User.findOne({ email });
    if (!user) return res.status(404).send("User not found");

    const oAuth2Client = new google.auth.OAuth2(
      process.env.CLIENT_ID,
      process.env.CLIENT_SECRET,
      process.env.REDIRECT_URI,
    );

    oAuth2Client.setCredentials({
      refresh_token: user.refresh_token,
    });

    const gmail = google.gmail({ version: "v1", auth: oAuth2Client });

    const attachment = await gmail.users.messages.attachments.get({
      userId: "me",
      messageId,
      id: attachmentId,
    });

    const buffer = Buffer.from(attachment.data.data, "base64");

    // ? VERY IMPORTANT (forces PDF viewer, not download)
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "inline");

    res.send(buffer);
  } catch (err) {
    console.error(err);
    res.status(500).send("Failed to load attachment");
  }
});

// POST /emailsync/archive
router.post("/archive", async (req, res) => {
  try {
    const { email, messageId } = req.body;

    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: "User not found" });

    const oAuth2Client = new google.auth.OAuth2(
      process.env.CLIENT_ID,
      process.env.CLIENT_SECRET,
      process.env.REDIRECT_URI,
    );

    oAuth2Client.setCredentials({ refresh_token: user.refresh_token });
    const { token } = await oAuth2Client.getAccessToken();
    oAuth2Client.setCredentials({ access_token: token });

    const gmail = google.gmail({ version: "v1", auth: oAuth2Client });

    await gmail.users.messages.modify({
      userId: "me",
      id: messageId,
      requestBody: {
        removeLabelIds: ["INBOX"],
      },
    });

    res.json({ success: true });
  } catch (err) {
    console.error("Archive error:", err);
    res.status(500).json({ error: "Failed to archive email" });
  }
});

// POST /emailsync/unarchive
router.post("/unarchive", async (req, res) => {
  try {
    const { email, messageId } = req.body;

    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: "User not found" });

    const oAuth2Client = new google.auth.OAuth2(
      process.env.CLIENT_ID,
      process.env.CLIENT_SECRET,
      process.env.REDIRECT_URI,
    );

    oAuth2Client.setCredentials({ refresh_token: user.refresh_token });
    const { token } = await oAuth2Client.getAccessToken();
    oAuth2Client.setCredentials({ access_token: token });

    const gmail = google.gmail({ version: "v1", auth: oAuth2Client });

    await gmail.users.messages.modify({
      userId: "me",
      id: messageId,
      requestBody: {
        addLabelIds: ["INBOX"],
      },
    });

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to unarchive email" });
  }
});

//

const nodemailer = require("nodemailer");
router.post("/reply", async (req, res) => {
  const { to, subject, message } = req.body;
  console.log("Reply request:", { to, subject, message });
  try {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      // auth: {
      //   user: "janavijpatil0406@gmail.com",      // hardcoded sender
      //   pass: "viik jhjr caru xvnt"         // Gmail App Password
      // }
      // auth: {
      //   user: "support@snptaxandfinancials.com", // hardcoded sender
      //   pass: "flni veia wext jwzv", // Gmail App Password
      // },
      auth: {
        user: "silpa@snptaxandfinancials.com", // hardcoded sender
        pass: "ogdp bgji mckz oiis", // Gmail App Password
      },
      //ogdp bgji mckz oiis
    });

    await transporter.sendMail({
      from: "silpa@snptaxandfinancials.com",
      to: to || "hardcodedreceiver@gmail.com",
      // subject: "Re: " + subject,
       subject: subject,
      text: message,
    });

    res.json({ success: true, message: "Reply sent successfully" });
  } catch (error) {
    console.error("Reply error:", error);
    res.status(500).json({ success: false });
  }
});

module.exports = router;
