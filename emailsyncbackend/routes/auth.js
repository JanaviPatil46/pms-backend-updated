const express = require('express');
const router = express.Router();
const { google } = require('googleapis');
const User = require('../models/User');
require('dotenv').config();

const oauth2Client = new google.auth.OAuth2(
  process.env.CLIENT_ID,
  process.env.CLIENT_SECRET,
  process.env.REDIRECT_URI
);

router.get('/google', (req, res) => {
  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: ['https://www.googleapis.com/auth/gmail.readonly','https://www.googleapis.com/auth/gmail.modify']
  });
  res.redirect(authUrl);
});

router.get('/google/callback', async (req, res) => {
 const { code } = req.query;
 const { tokens } = await oauth2Client.getToken(code);
 oauth2Client.setCredentials(tokens);

 const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
 const profile = await gmail.users.getProfile({ userId: 'me' });

 const email = profile.data.emailAddress;
console.log("Authenticated user email:", email);
 await User.findOneAndUpdate(
   { email },
   {
     email,
     access_token: tokens.access_token,
     refresh_token: tokens.refresh_token,
     expiry_date: tokens.expiry_date
   },
   { upsert: true }
  );

 res.redirect(`http://localhost:3000?email=${email}`);
});

// router.get('/google/callback', async (req, res) => {
//   try {
//     const { code } = req.query;
//     const { tokens } = await oauth2Client.getToken(code);

//     oauth2Client.setCredentials(tokens);

//     await User.findOneAndUpdate(
//       { email: tokens.id_token_email }, // or from token decode
//       {
//         access_token: tokens.access_token,
//         refresh_token: tokens.refresh_token,
//         expiry_date: tokens.expiry_date
//       },
//       { upsert: true }
//     );

//     return res.redirect(`http://localhost:3000`);
//   } catch (err) {
//     console.error(err);
//     return res.status(500).send("OAuth error");
//   }
// });


router.get("/emails/unread", async (req, res) => {
  // const user = await User.findOne({ email: req.user.email });
const user = await User.findOne({ email: "janavijpatil0406@gmail.com" });

  oauth2Client.setCredentials({
    refresh_token: user.refresh_token
  });

  const gmail = google.gmail({ version: "v1", auth: oauth2Client });

  const result = await gmail.users.messages.list({
    userId: "me",
    q: "is:unread"
  });

  res.json(result.data);
});

router.get("/emails/read", async (req, res) => {
  // const user = await User.findOne({ email: req.user.email });
const user = await User.findOne({ email: "janavijpatil0406@gmail.com" });

  oauth2Client.setCredentials({
    refresh_token: user.refresh_token
  });

  const gmail = google.gmail({ version: "v1", auth: oauth2Client });

  const result = await gmail.users.messages.list({
    userId: "me",
    q: "is:read"
  });

  res.json(result.data);
});

const EmailMessage = require("../models/EmailMessage");
// router.get("/emails/sync", async (req, res) => {
//   const user = await User.findOne({ email: "janavijpatil0406@gmail.com" });

//   oauth2Client.setCredentials({
//     refresh_token: user.refresh_token
//   });

//   const gmail = google.gmail({ version: "v1", auth: oauth2Client });

//   const list = await gmail.users.messages.list({
//     userId: "me",
//     maxResults: 50
//   });

//   for (const msg of list.data.messages || []) {
//     const fullMsg = await gmail.users.messages.get({
//       userId: "me",
//       id: msg.id,
//       format: "full"
//     });

//     const headers = fullMsg.data.payload.headers;
//     const getHeader = (name) =>
//       headers.find(h => h.name === name)?.value || "";

//     const isRead = !fullMsg.data.labelIds.includes("UNREAD");

//     await EmailMessage.findOneAndUpdate(
//       { messageId: fullMsg.data.id },
//       {
//         messageId: fullMsg.data.id,
//         threadId: fullMsg.data.threadId,
//         subject: getHeader("Subject"),
//         from: getHeader("From"),
//         body: "",
//         read: isRead
//       },
//       { upsert: true }
//     );
//   }

//   res.json({ success: true, synced: list.data.messages.length });
// });
router.get("/emails/sync", async (req, res) => {
  const user = await User.findOne({ email: "janavijpatil0406@gmail.com" });

  oauth2Client.setCredentials({
    refresh_token: user.refresh_token
  });

  const gmail = google.gmail({ version: "v1", auth: oauth2Client });

  const list = await gmail.users.messages.list({
    userId: "me",
    maxResults: 50
  });

  let updatedCount = 0;

  for (const msg of list.data.messages || []) {
    const fullMsg = await gmail.users.messages.get({
      userId: "me",
      id: msg.id,
      format: "full"
    });

    // 🔍 Check if this thread exists in DB
    const threadExists = await EmailMessage.exists({
      threadId: fullMsg.data.threadId
    });

    if (!threadExists) continue; // ❌ Skip new threads

    const headers = fullMsg.data.payload.headers;
    const getHeader = (name) =>
      headers.find(h => h.name === name)?.value || "";

    const isRead = !fullMsg.data.labelIds.includes("UNREAD");

    await EmailMessage.findOneAndUpdate(
      { messageId: fullMsg.data.id },
      {
        subject: getHeader("Subject"),
        from: getHeader("From"),
        read: isRead
      },
      { new: true } // ❌ no upsert
    );

    updatedCount++;
  }

  res.json({ success: true, updated: updatedCount });
});


router.post("/emails/mark-thread-read/:threadId", async (req, res) => {
  const user = await User.findOne({ email: "janavijpatil0406@gmail.com" });

  oauth2Client.setCredentials({
    refresh_token: user.refresh_token
  });

  const gmail = google.gmail({ version: "v1", auth: oauth2Client });

  const thread = await gmail.users.threads.get({
    userId: "me",
    id: req.params.threadId
  });

  for (const msg of thread.data.messages) {
    await gmail.users.messages.modify({
      userId: "me",
      id: msg.id,
      requestBody: {
        removeLabelIds: ["UNREAD"]
      }
    });
  }

  // Also update MongoDB
  await EmailMessage.updateMany(
    { threadId: req.params.threadId },
    { read: true }
  );

  res.json({ success: true });
});

router.post("/emails/archive-thread/:threadId", async (req, res) => {
  const user = await User.findOne({ email: "janavijpatil0406@gmail.com" });

  oauth2Client.setCredentials({
    refresh_token: user.refresh_token
  });

  const gmail = google.gmail({ version: "v1", auth: oauth2Client });

  const thread = await gmail.users.threads.get({
    userId: "me",
    id: req.params.threadId
  });

  for (const msg of thread.data.messages) {
    await gmail.users.messages.modify({
      userId: "me",
      id: msg.id,
      requestBody: {
        removeLabelIds: ["INBOX"]
      }
    });
  }

  // Update MongoDB
  await EmailMessage.updateMany(
    { threadId: req.params.threadId },
    { archived: true }
  );

  res.json({ success: true, archived: true });
});

router.post("/emails/unarchive-thread/:threadId", async (req, res) => {
  const user = await User.findOne({ email: "janavijpatil0406@gmail.com" });

  oauth2Client.setCredentials({
    refresh_token: user.refresh_token
  });

  const gmail = google.gmail({ version: "v1", auth: oauth2Client });

  const thread = await gmail.users.threads.get({
    userId: "me",
    id: req.params.threadId
  });

  for (const msg of thread.data.messages) {
    await gmail.users.messages.modify({
      userId: "me",
      id: msg.id,
      requestBody: {
        addLabelIds: ["INBOX"]
      }
    });
  }

  // Update MongoDB
  await EmailMessage.updateMany(
    { threadId: req.params.threadId },
    { archived: false }
  );

  res.json({ success: true, archived: false });
});

module.exports = router;
