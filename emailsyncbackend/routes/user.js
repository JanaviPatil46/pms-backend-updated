const express = require("express");
const router = express.Router();
const { google } = require("googleapis");
const User = require("../models/User");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const EmailMessage = require("../models/EmailMessage");

const Account = require("../models/Account");
const Contact = require("../models/Contact");

const syncLocks = new Map();
//async function syncEmailsForUser(email) {
//  const user = await User.findOne({ email });
//  if (!user) return;

 // const userEmail = user.email.toLowerCase();

 // const oAuth2Client = new google.auth.OAuth2(
  //  process.env.CLIENT_ID,
  //  process.env.CLIENT_SECRET,
  //  process.env.REDIRECT_URI
 // );

 // oAuth2Client.setCredentials({ refresh_token: user.refresh_token });
 // const { token } = await oAuth2Client.getAccessToken();
 // oAuth2Client.setCredentials({ access_token: token });

 // const gmail = google.gmail({ version: "v1", auth: oAuth2Client });

 //const threadList = await gmail.users.threads.list({
 //  userId: "me",
  // q: "in:anywhere",

  //  maxResults: 250,
  //});
 // const threads = threadList.data.threads || [];


//let allThreads = [];
//let pageToken = null;

//do {
 // const res = await gmail.users.threads.list({
   // userId: "me",
  //  q: "in:anywhere after:1735689600",
  //  pageToken,
 // });

 // allThreads.push(...(res.data.threads || []));
 // pageToken = res.data.nextPageToken;

//} while (pageToken);

//const threads = allThreads;
 // const contacts = await Contact.find({}, { email: 1 });
 // const contactEmails = contacts
 //   .map((c) => c.email?.toLowerCase().trim())
  //  .filter(Boolean);
//console.log("contactEmails",contactEmails)

//  const extractEmail = (fromHeader = "") => {
  //  const match = fromHeader.match(/<(.*)>/);
  //  return (match ? match[1] : fromHeader).toLowerCase().trim();
 // };

  //const extractToEmails = (headers) => {
  //  const toHeader = headers.find((h) => h.name === "To")?.value || "";
  //  return (
   //   toHeader.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || []
   // ).map((e) => e.toLowerCase().trim());
 // };

 // const getBodyFromPayload = (payload) => {
  //  if (!payload) return "";
  //  if (payload.body?.data)
  //    return Buffer.from(payload.body.data, "base64").toString("utf8");
  //  if (payload.parts)
    //  for (const part of payload.parts) {
     //   const body = getBodyFromPayload(part);
     //   if (body) return body;
    //  }
  //  return "";
 // };
//const extractAccountIdFromSubject = (subject = "") => {
 // const match = subject.match(/^#([a-fA-F0-9]{24})/);
  //return match ? match[1] : null;
//};
//const isAllowedFolder = (labelIds = []) => {
  //return (
  //  labelIds.includes("INBOX") ||
   // labelIds.includes("SENT") ||
  //  labelIds.includes("SPAM")
 // );
//};

//const getFolderFromLabels = (labelIds = []) => {
  //if (labelIds.includes("SENT")) return "sent";
 // if (labelIds.includes("INBOX")) return "inbox";
 // if (labelIds.includes("SPAM")) return "spam";
 // return null;
//};
 // const emailDocs = [];

 // for (const thread of threads) {
    //const fullThread = await gmail.users.threads.get({
     // userId: "me",
    //  id: thread.id,
  //  });

  //  for (const msg of fullThread.data.messages || []) {

    //    const labelIds = msg.labelIds || [];

      // ? Folder filter
    //  if (!isAllowedFolder(labelIds)) continue;
    //  const headers = msg.payload.headers;

   //   const subject =
     //   headers.find((h) => h.name === "Subject")?.value || "(No Subject)";
    //  const from =
    //    headers.find((h) => h.name === "From")?.value || "(No Sender)";
   //   const senderEmail = extractEmail(from);
   //   const toEmails = extractToEmails(headers);

   //   const isFromContact = contactEmails.includes(senderEmail);
   //   const isToContact = toEmails.some((e) => contactEmails.includes(e));
   //   const isFromUser = senderEmail === userEmail;

      // ? NEW: subject-based Account mapping
   //   const accountIdFromSubject = extractAccountIdFromSubject(subject);
   //   const forcedAccount = accountIdFromSubject
   //     ? await Account.findById(accountIdFromSubject)
   //     : null;

   //   if (!forcedAccount && !isFromContact && !isToContact && !isFromUser) {
   //     continue;
   //   }

    //  let accounts = [];

      // ?? SUBJECT-BASED PATH
    //  if (forcedAccount) {
   //     accounts = [forcedAccount];
   //   }
      // ?? EXISTING LOGIC (UNCHANGED)
    //  else {
     //   let contact;
      //  if (senderEmail === userEmail) {
      //   const matchedTo = toEmails.find((e) =>
         //   contactEmails.includes(e)
       //   );
       //   if (!matchedTo) continue;
       //   contact = await Contact.findOne({ email: matchedTo });
      //  } else {
      //    contact = await Contact.findOne({ email: senderEmail });
      //  }

     //   if (!contact) continue;

    //    const accountIds = contact.accountIds || [];
     //   if (!accountIds.length) continue;

    //    accounts = await Account.find({ _id: { $in: accountIds } })
     //     .select("_id accountName contacts")
     //     .populate("contacts.contact");
    //  }

   //   const formattedAccounts = accounts.map((acc) => ({
    //    accountId: acc._id,
    //    accountName: acc.accountName,
     //   contacts: forcedAccount
     //     ? []
     //     : acc.contacts.filter((c) => c.canEmailSync),
    //  }));

    //  const body = getBodyFromPayload(msg.payload);
  // const folder = getFolderFromLabels(labelIds);
    //  formattedAccounts.forEach((acc) => {
    //    if (forcedAccount) {
      //    emailDocs.push({
       //     messageId: msg.id,
       //     threadId: thread.id,
       //     accountId: acc.accountId,
       //     accountName: acc.accountName,
       //     subject,
       //     from,
        //    to: toEmails,
        //    body,
      //      read: false,
       //     archived: false,
       //   });
      //  } else {
       //   acc.contacts.forEach((c) => {
          //  emailDocs.push({
          //    messageId: msg.id,
           //   threadId: thread.id,
           //   accountId: acc.accountId,
           //   accountName: acc.accountName,
           //   contactEmail: c.contact.email,
           //   subject,
           //   from,
           //   to: toEmails,
              
           //   body,
          //     direction: folder,
          //    read: false,
           //   archived: false,
          //  });
         // });
       // }
    //  });
   // }
 // }

 // if (emailDocs.length) {
  //  await EmailMessage.bulkWrite(
    //  emailDocs.map((doc) => ({
     //   updateOne: {
       //   filter: { messageId: doc.messageId },
       //   update: { $setOnInsert: doc },
        //  upsert: true,
       // },
     // })),
     // { ordered: false }
   // );
 // }

 // const profile = await gmail.users.getProfile({ userId: "me" });
  //await GmailSyncState.findOneAndUpdate(
  //  { email },
   // { lastHistoryId: profile.data.historyId, updatedAt: new Date() },
   // { upsert: true }
  //);
//}

// stores mails from 1 jan 2025 to til date
//async function syncEmailsForUser(email) {
  //const user = await User.findOne({ email });
 // if (!user) return;

 // const userEmail = user.email.toLowerCase();

 // const oAuth2Client = new google.auth.OAuth2(
 //   process.env.CLIENT_ID,
 //   process.env.CLIENT_SECRET,
  //  process.env.REDIRECT_URI
 // );

 // oAuth2Client.setCredentials({ refresh_token: user.refresh_token });

  //const gmail = google.gmail({ version: "v1", auth: oAuth2Client });

  //const contacts = await Contact.find({}, { email: 1 });
 // const contactEmails = contacts.map(c => c.email?.toLowerCase().trim()).filter(Boolean);

 // const extractEmail = f => (f?.match(/<(.*)>/)?.[1] || f || "").toLowerCase().trim();
 // const extractToEmails = h =>
 //   (h.find(x=>x.name==="To")?.value||"").match(/[^\s,]+@[^\s,]+/g)?.map(e=>e.toLowerCase())||[];

 // const getBody = p=>{
  //  if(p?.body?.data) return Buffer.from(p.body.data,"base64").toString();
  //  if(p?.parts) for(const part of p.parts){const b=getBody(part); if(b) return b;}
  //  return "";
 // };

 // const extractAccountIdFromSubject = s => s?.match(/^#([a-f0-9]{24})/i)?.[1];
 // const isAllowedFolder = l => l?.includes("INBOX")||l?.includes("SENT")||l?.includes("SPAM");
 // const getFolder = l => l?.includes("SENT")?"sent":l?.includes("INBOX")?"inbox":"spam";
 // const formatThreadDate = ms =>
  //  new Date(parseInt(ms)).toLocaleDateString("en-IN", {
   //   day: "2-digit",
   //   month: "long",
   //   year: "numeric"
  //  });
 // let pageToken = null;
 // let page = 0;
//let totalThreads = 0;
  //do {
   // page++;
   // console.log("?? Processing page:", page);

   // const res = await gmail.users.threads.list({
   //   userId: "me",
    //  q: "in:anywhere after:1735689600",
//q: "(in:inbox OR in:sent OR in:spam) after:1735689600",

   //   pageToken,
  //  });

  //  pageToken = res.data.nextPageToken;
   // const threads = res.data.threads || [];
//totalThreads += threads.length;
//console.log("?? TOTAL THREADS:", totalThreads);

   // const emailDocs = [];

  //  for (const thread of threads) {
   //   const fullThread = await gmail.users.threads.get({
    //    userId: "me",
    //    id: thread.id,
    //  });
//let latestThreadDate = 0;

//for (const msg of fullThread.data.messages || []) {
  //latestThreadDate = Math.max(latestThreadDate, parseInt(msg.internalDate));
//}

//const threadDate = new Date(latestThreadDate); 
   //   for (const msg of fullThread.data.messages || []) {
    //    if (!isAllowedFolder(msg.labelIds)) continue;

     //   const headers = msg.payload.headers;
     //   const subject = headers.find(h=>h.name==="Subject")?.value || "";
     //   const from = headers.find(h=>h.name==="From")?.value || "";
      //  const sender = extractEmail(from);
     //   const toEmails = extractToEmails(headers);

     //   const forcedId = extractAccountIdFromSubject(subject);
     //   const forcedAccount = forcedId ? await Account.findById(forcedId) : null;

      //  const relevant =
      //    forcedAccount ||
      //    contactEmails.includes(sender) ||
       //   toEmails.some(e=>contactEmails.includes(e)) ||
      //    sender===userEmail;

     //   if(!relevant) continue;
//
    //    let accounts=[];
    //    if(forcedAccount) accounts=[forcedAccount];
    //    else{
       //   const contact = sender===userEmail
        //    ? await Contact.findOne({email:toEmails.find(e=>contactEmails.includes(e))})
        //    : await Contact.findOne({email:sender});

       ////   if(!contact?.accountIds?.length) continue;
       //   accounts = await Account.find({_id:{$in:contact.accountIds}});
      //  }

     //   const body = getBody(msg.payload);
     //   const folder = getFolder(msg.labelIds);

     //   for(const acc of accounts){
       //   emailDocs.push({
         //   messageId: msg.id,
         //   threadId: thread.id,
 //  threadDate,
            
          //  accountId: acc._id,
          //  accountName: acc.accountName,
          //  subject,
         //   from,
        //    to: toEmails,
        //    body,
        //    direction: folder,
        //    read:false,
        //    archived:false
       //   });

       //   console.log("?? Queued:", subject);
     //   }
    //  }
   // }

   // if(emailDocs.length){
   //   const result = await EmailMessage.bulkWrite(
    //    emailDocs.map(d=>({
     //     updateOne:{
       //     filter:{messageId:d.messageId},
      //      update:{$setOnInsert:d},
      //      upsert:true
      //    }
       // })),
     //   {ordered:false}
    //  );

   //   console.log(`? Page ${page} saved ?`, result.upsertedCount);
  //  }

 // } while(pageToken);

//  const profile = await gmail.users.getProfile({ userId: "me" });

 // await GmailSyncState.findOneAndUpdate(
  //  { email },
  //  { lastHistoryId: profile.data.historyId, updatedAt: new Date() },
  //  { upsert: true }
 // );

 // console.log("?? FULL SYNC COMPLETED");
//}

async function syncEmailsForUser(email) {
  const user = await User.findOne({ email });
  if (!user) return;

  const userEmail = user.email.toLowerCase();

  const syncState =
    (await GmailSyncState.findOne({ email })) || {};

  const lastThreadId = syncState.lastThreadId || null;
  let reachedLast = !lastThreadId;

  const oAuth2Client = new google.auth.OAuth2(
    process.env.CLIENT_ID,
    process.env.CLIENT_SECRET,
    process.env.REDIRECT_URI
  );

  oAuth2Client.setCredentials({ refresh_token: user.refresh_token });

  const gmail = google.gmail({ version: "v1", auth: oAuth2Client });

  const contacts = await Contact.find({}, { email: 1 });
  const contactEmails = contacts.map(c => c.email?.toLowerCase().trim()).filter(Boolean);

  const extractEmail = f => (f?.match(/<(.*)>/)?.[1] || f || "").toLowerCase().trim();

  const extractToEmails = h =>
    (h.find(x => x.name === "To")?.value || "")
      .match(/[^\s,]+@[^\s,]+/g)?.map(e => e.toLowerCase()) || [];

  const getBody = p => {
    if (p?.body?.data) return Buffer.from(p.body.data, "base64").toString();
    if (p?.parts) for (const part of p.parts) {
      const b = getBody(part);
      if (b) return b;
    }
    return "";
  };

  const extractAccountIdFromSubject = s => s?.match(/^#([a-f0-9]{24})/i)?.[1];
  const isAllowedFolder = l => l?.includes("INBOX") || l?.includes("SENT") || l?.includes("SPAM");
  const getFolder = l => l?.includes("SENT") ? "sent" : l?.includes("INBOX") ? "inbox" : "spam";

  let pageToken = null;
  let newestThreadId = null;

  do {
    const res = await gmail.users.threads.list({
      userId: "me",
      q: "(in:inbox OR in:sent OR in:spam )",
      maxResults: 20,
      pageToken
    });

    pageToken = res.data.nextPageToken;
    const threads = res.data.threads || [];

    const emailDocs = [];

    for (const thread of threads) {

      if (!reachedLast) {
        if (thread.id === lastThreadId) reachedLast = true;
        continue;
      }

      if (!newestThreadId) newestThreadId = thread.id;

      const fullThread = await gmail.users.threads.get({
        userId: "me",
        id: thread.id,
      });

      let latestThreadDate = 0;

      for (const msg of fullThread.data.messages || []) {
        latestThreadDate = Math.max(latestThreadDate, parseInt(msg.internalDate));
      }

      const threadDate = new Date(latestThreadDate);

      for (const msg of fullThread.data.messages || []) {
        if (!isAllowedFolder(msg.labelIds)) continue;

        const headers = msg.payload.headers;
        const subject = headers.find(h => h.name === "Subject")?.value || "";
        const from = headers.find(h => h.name === "From")?.value || "";
        const sender = extractEmail(from);
        const toEmails = extractToEmails(headers);

        const forcedId = extractAccountIdFromSubject(subject);
        const forcedAccount = forcedId ? await Account.findById(forcedId) : null;

        const relevant =
          forcedAccount ||
          contactEmails.includes(sender) ||
          toEmails.some(e => contactEmails.includes(e)) ||
          sender === userEmail;

        if (!relevant) continue;

        let accounts = [];

        if (forcedAccount) accounts = [forcedAccount];
        else {
          const contact = sender === userEmail
            ? await Contact.findOne({ email: toEmails.find(e => contactEmails.includes(e)) })
            : await Contact.findOne({ email: sender });

          if (!contact?.accountIds?.length) continue;
          accounts = await Account.find({ _id: { $in: contact.accountIds } });
        }

        const body = getBody(msg.payload);
        const folder = getFolder(msg.labelIds);

        for (const acc of accounts) {
          emailDocs.push({
            messageId: msg.id,
            threadId: thread.id,
            threadDate,
            subject,
            from,
            to: toEmails,
            body,
            direction: folder,
            read: false,
            archived: false
          });
        }
      }
    }

    if (emailDocs.length) {
      await EmailMessage.bulkWrite(
        emailDocs.map(d => ({
          updateOne: {
            filter: { messageId: d.messageId },
            update: { $setOnInsert: d },
            upsert: true
          }
        })),
        { ordered: false }
      );
    }

    if (newestThreadId) {
      await GmailSyncState.findOneAndUpdate(
        { email },
        {
          lastThreadId: newestThreadId,
          updatedAt: new Date()
        },
        { upsert: true }
      );
    }

  } while (pageToken);

  console.log("? BATCH SYNC COMPLETED");
}



async function runSyncWithLock(email, type = "active") {
  if (syncLocks.get(email)) {
    console.log("?? Sync already in progress for", email);
    return { alreadyRunning: true };
  }

  syncLocks.set(email, true);
  console.log("?? Sync started for", email);

  try {
    await syncEmailsForUser(email, type);
    console.log("? Sync completed for", email);
    return { success: true };
  } catch (err) {
    console.error("? Sync failed for", email, err);
    throw err;
  } finally {
    syncLocks.delete(email);
    console.log("?? Lock released for", email);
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
    
//const msgRes = await gmail.users.messages.get({
     //   userId: "me",
     //   id: item.message.id,
     //   format: "full",
     // });
let msgRes;

try {
  msgRes = await gmail.users.messages.get({
    userId: "me",
    id: item.message.id,
    format: "full",
  });
} catch (err) {
  console.log("? Skipped deleted message:", item.message.id);
  continue;
}


      const msg = msgRes.data;
if (!msg || !msg.payload) {
  console.log("? Empty message payload, skipping:", item.message.id);
  continue;
}
      const labelIds = msg.labelIds || [];

      // ? Folder filter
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
  msg.payload?.body?.data || "",
  "base64"
).toString("utf8");
  const folder = getFolderFromLabels(labelIds);
      if (forcedAccount) {
        await EmailMessage.updateOne(
          { messageId: msg.id },
          {
            $setOnInsert: {
              messageId: msg.id,
              threadId: msg.threadId,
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
      //to: to || "hardcodedreceiver@gmail.com",

      to:"nag.venkata@snpsofttech.com",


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
