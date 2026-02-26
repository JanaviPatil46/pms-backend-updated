const express = require('express');
const router = express.Router();

const EmailMessage = require("../models/EmailMessage");


// GET /emailsync/messages
// Returns emails grouped by threadId (conversation-wise)

// router.get('/messages', async (req, res) => {
//   try {
//     const threads = await EmailMessage.aggregate([
//       // 1. Sort all messages by newest first
//       { $sort: { createdAt: -1 } },

//       // 2. Group by threadId (conversation)
//       {
//         $group: {
//           _id: "$threadId",
//           messages: { $push: "$$ROOT" },   // All replies in this thread
//           latest: { $first: "$$ROOT" }     // Latest reply for preview
//         }
//       },

//       // 3. Sort threads by latest message time
//       { $sort: { "latest.createdAt": -1 } }
//     ]);

//     res.json({ threads });

//   } catch (err) {
//     console.error('Error fetching messages:', err);
//     res.status(500).json({ error: 'Internal server error' });
//   }
// });

//working for # meessages 
router.get('/messagesnotification', async (req, res) => {
  try {
    const threads = await EmailMessage.aggregate([
      // 1️⃣ Only messages with # in subject
      {
      //  $match: {
      //    subject: { $regex: "#", $options: "i" }
      //  }
$match: {
  subject: {
    $regex: "#[a-f0-9]{24}",
    $options: "i"
  }
}

      },

      // 2️⃣ Newest messages first
      { $sort: { createdAt: -1 } },

      // 3️⃣ Group by thread (conversation)
      {
        $group: {
          _id: "$threadId",
          messages: { $push: "$$ROOT" },   // all replies
          latest: { $first: "$$ROOT" }     // latest message
        }
      },

      // 4️⃣ Sort threads by latest message
      { $sort: { "latest.createdAt": -1 } }
    ]);

    res.json({ threads });

  } catch (err) {
    console.error("Error fetching # messages:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// router.get('/messages', async (req, res) => {
//   try {
//     const threads = await EmailMessage.aggregate([
//       // 1️⃣ Exclude subjects containing #
//       {
//         $match: {
//           subject: { $not: { $regex: "#", $options: "i" } }
//         }
//       },

//       // 2️⃣ Newest messages first
//       { $sort: { createdAt: -1 } },

//       // 3️⃣ Group by thread (conversation)
//       {
//         $group: {
//           _id: "$threadId",
//           messages: { $push: "$$ROOT" },
//           latest: { $first: "$$ROOT" }
//         }
//       },

//       // 4️⃣ Sort threads by latest message
//       { $sort: { "latest.createdAt": -1 } }
//     ]);

//     res.json({ threads });

//   } catch (err) {
//     console.error("Error fetching non-# messages:", err);
//     res.status(500).json({ error: "Internal server error" });
//   }
// });

// router.post("/messages", async (req, res) => {
//   try {
//     const { emails = [] } = req.body;
// console.log("Filtering messages for emails:", emails);
//     if (!emails.length) {
//       return res.json({ threads: [] });
//     }

//     const threads = await EmailMessage.aggregate([
//       // 1️⃣ Filter messages
//       {
//         $match: {
//           subject: { $not: { $regex: "#", $options: "i" } },

//           $expr: {
//             $gt: [
//               {
//                 $size: {
//                   $setIntersection: [
//                     emails,
//                     {
//                       $concatArrays: [
//                         { $cond: [{ $isArray: "$to" }, "$to", []] },
//                         { $cond: [{ $isArray: "$cc" }, "$cc", []] },
//                         { $cond: [{ $isArray: "$bcc" }, "$bcc", []] },
//                         [{ $ifNull: ["$from", ""] }]
//                       ]
//                     }
//                   ]
//                 }
//               },
//               0
//             ]
//           }
//         }
//       },

//       // 2️⃣ Newest messages first
//       { $sort: { createdAt: -1 } },

//       // 3️⃣ Group by thread
//       {
//         $group: {
//           _id: "$threadId",
//           messages: { $push: "$$ROOT" },
//           latest: { $first: "$$ROOT" }
//         }
//       },

//       // 4️⃣ Sort threads by latest message
//       { $sort: { "latest.createdAt": -1 } }
//     ]);

//     res.json({ threads });
//   } catch (err) {
//     console.error("Error fetching filtered messages:", err);
//     res.status(500).json({ error: "Internal server error" });
//   }
// });


// router.post("/messages", async (req, res) => {
//   try {
//     const { emails = [] } = req.body;
//     console.log("Incoming filter emails:", emails);

//     if (!emails.length) {
//       return res.json({ activeThreads: [], archivedThreads: [] });
//     }

//     const threads = await EmailMessage.aggregate([
//       {
//         $match: {
//           subject: { $not: { $regex: "#", $options: "i" } },
//           $or: [
//             { from: { $in: emails } },
//             { contactEmail: { $in: emails } }
//           ]
//         }
//       },
//       { $sort: { createdAt: -1 } },
//       {
//         $group: {
//           _id: "$threadId",
//           messages: { $push: "$$ROOT" },
//           latest: { $first: "$$ROOT" },
//           archived: { $first: "$archived" }   // 👈 capture archived flag
//         }
//       },
//       { $sort: { "latest.createdAt": -1 } }
//     ]);

//     // 🔥 Split archived & active
//     const activeThreads = threads.filter(t => !t.archived);
//     const archivedThreads = threads.filter(t => t.archived);

//     console.log("Active threads:", activeThreads.length);
//     console.log("Archived threads:", archivedThreads.length);

//     res.json({ activeThreads, archivedThreads });

//   } catch (err) {
//     console.error("Error fetching filtered messages:", err);
//     res.status(500).json({ error: "Internal server error" });
//   }
// });

//router.post("/messages", async (req, res) => {
//  try {
   // const { emails = [] } = req.body;
   // console.log("Incoming filter emails:", emails);

   // if (!emails.length) {
   //   return res.json({ threads: [] });
  //  }

   // const threads = await EmailMessage.aggregate([
    //  {
     //   $match: {
     //     subject: { $not: { $regex: "#", $options: "i" } },
     //     $or: [
      //      { from: { $in: emails } },
      //      { contactEmail: { $in: emails } }
      ////    ]
     //   }
    //  },
     // { $sort: { createdAt: -1 } },
     // {
      //  $group: {
      //    _id: "$threadId",
      //    messages: { $push: "$$ROOT" },
      //    latest: { $first: "$$ROOT" }
      //  }
    //  },
    //  { $sort: { "latest.createdAt": -1 } }
  //  ]);

    // 🔥 Extract & log matched emails
   // const matchedEmails = new Set();

   // threads.forEach(thread => {
    //  thread.messages.forEach(msg => {
     //   if (emails.includes(msg.from)) {
      //    matchedEmails.add(msg.from);
      //  }
      //  if (emails.includes(msg.contactEmail)) {
      //    matchedEmails.add(msg.contactEmail);
      //  }
     // });
  //  });

  //  console.log("✅ Matched emails used in filtering:", [...matchedEmails]);

  //  res.json({ threads });
  //} catch (err) {
   // console.error("Error fetching filtered messages:", err);
   // res.status(500).json({ error: "Internal server error" });
 // }
//});
router.post("/messages", async (req, res) => {
  try {
    const { emails = [] } = req.body;

    if (!emails.length) return res.json({ threads: [] });

    const threads = await EmailMessage.aggregate([

      // Normalize FROM + TO
      {
        $addFields: {
          fromEmail: {
            $toLower: {
              $trim: {
                input: {
                  $arrayElemAt: [
                    { $split: ["$from", "<"] },
                    1
                  ]
                },
                chars: ">"
              }
            }
          },

          toEmails: {
            $map: {
              input: "$to",
              as: "t",
              in: {
                $toLower: {
                  $trim: {
                    input: "$$t",
                    chars: "<>"
                  }
                }
              }
            }
          }
        }
      },

      // Match emails
      {
        $match: {
          subject: { $not: { $regex: "#", $options: "i" } },
          $or: [
            { fromEmail: { $in: emails } },
            { toEmails: { $in: emails } }
          ]
        }
      },

      { $sort: { createdAt: -1 } },

      {
        $group: {
          _id: "$threadId",
          messages: { $push: "$$ROOT" },
          latest: { $first: "$$ROOT" }
        }
      },

      { $sort: { "latest.createdAt": -1 } }

    ]);

    res.json({ threads });

  } catch (err) {
    console.error("Error fetching filtered messages:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});




// router.get('/messages/unread-count', async (req, res) => {
//   try {
//     const unreadCount = await EmailMessage.countDocuments({
//       read: false,
//       archived: false   // optional: ignore archived mails
//     });

//     res.json({ unreadCount });

//   } catch (err) {
//     console.error("Error fetching unread count:", err);
//     res.status(500).json({ error: "Internal server error" });
//   }
// });

router.get('/messages/unread-count', async (req, res) => {
  try {
    const unreadCount = await EmailMessage.countDocuments({
      read: false,
      archived: false,          // optional
      subject: { $regex: /^#/, $options: "i" }  // starts with #
    });

    res.json({ unreadCount });

  } catch (err) {
    console.error("Error fetching unread count:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/threads/mark-read", async (req, res) => {
  try {
    const { threadId } = req.body;

    if (!threadId) {
      return res.status(400).json({ error: "threadId is required" });
    }

    const result = await EmailMessage.updateMany(
      { threadId },
      { $set: { read: true } }
    );

    res.json({ success: true, modified: result.modifiedCount });

  } catch (err) {
    console.error("Error marking thread read:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/threads/archive", async (req, res) => {
  try {
    const { threadId, archived } = req.body; // true / false

    if (!threadId || archived === undefined) {
      return res.status(400).json({ error: "threadId & archived are required" });
    }

    const result = await EmailMessage.updateMany(
      { threadId },
      { $set: { archived } }
    );

    res.json({ success: true, modified: result.modifiedCount });

  } catch (err) {
    console.error("Error archiving thread:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});


module.exports = router;
