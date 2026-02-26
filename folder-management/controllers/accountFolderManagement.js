//const fs = require("fs");
const fs = require("fs-extra");
const path = require("path");
const multer = require("multer");
const unzipper = require("unzipper");
const stream = require("stream")
const fse = require("fs-extra"); // safer recursive copy/delete
const InvoiceLock = require("../models/InvoiceLock");
const Approvals = require("../models/Approval")
const EsignRequests = require("../models/EsignRequest")
const cron = require("node-cron");
const mongoose = require("mongoose");
const Account = require("../models/AccountNewModel")
// ============================
// ?? Base Upload Path & Helpers
// ============================
const BASE_UPLOAD_PATH = path.join(__dirname, "../uploads/accounts");

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) fs.mkdirSync(dirPath, { recursive: true });
}

function getMetaPath(folderPath, fileName = null) {
  ensureDir(folderPath);
  return fileName
    ? path.join(folderPath, `${fileName}.meta.json`)
    : path.join(folderPath, "folder.meta.json");
}

function readMeta(folderPath, fileName = null) {
  const metaPath = getMetaPath(folderPath, fileName);
  if (fs.existsSync(metaPath)) {
    try {
      return JSON.parse(fs.readFileSync(metaPath, "utf8"));
    } catch (err) {
      console.error("Error reading metadata:", metaPath, err);
      return {};
    }
  }
  return {};
}

function writeMeta(folderPath, data, fileName = null) {
  const metaPath = getMetaPath(folderPath, fileName);
  try {
    fs.writeFileSync(metaPath, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("Error writing metadata:", metaPath, err);
  }
}
function formatUploadedDate(date = new Date()) {
  return date
    .toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
    })
    .replace(/,/g, "")
    .toUpperCase()
    .replace(" ", "-");
}

// Multer memory storage
const storageFolderzip = multer.memoryStorage();
const uploadFolder = multer({
  storage: storageFolderzip,   // FIXED
  fileFilter: (req, file, cb) => {
    if (!file.originalname) {
      console.log("Skipping empty file...");
      return cb(null, false);
    }
    cb(null, true);
  },
});

// ?? MAIN CONTROLLER
const uploadFolderZipFplder = async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Missing ZIP file" });

  const folderPath = req.body.folderPath || "";
  const extractPath = path.join(__dirname, "../uploads/accounts", folderPath);

  try {
    console.log("Extracting ZIP to:", extractPath);
    await fs.ensureDir(extractPath);

    await extractZipWithoutRoot(req.file.buffer, extractPath);  // ? new extraction
    await removeDoubleFolder(extractPath);                      // ? FIX test/test issue

    await createMetaForFilesAndFoldersDetailed(extractPath);    // ? your META generator

    return res.json({
      message: "Folder extracted and META created successfully",
      path: extractPath,
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Extraction server error" });
  }
};
const mergeUnzippedFolderToTarget = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "Missing ZIP file" });
    }

    const targetPath = path.join(
      __dirname,
      "../uploads/accounts",
      req.body.folderPath || ""
    );

    await fs.ensureDir(targetPath);
    console.log("Extracting ZIP into:", targetPath);

    const directory = await unzipper.Open.buffer(req.file.buffer);

    // Detect top-level entries in ZIP
    const topLevelNames = new Set();
    directory.files.forEach((f) => {
      if (f.path && !f.path.startsWith("__MACOSX")) {
        const parts = f.path.replace(/\\/g, "/").split("/").filter(Boolean);
        if (parts.length > 0) topLevelNames.add(parts[0]);
      }
    });

    const removeRoot = topLevelNames.size === 1;

    // Temporary extraction folder (to handle move)
    // Use parent of targetPath to prevent extra root folder
    const parentPath = path.dirname(targetPath);
    const tempExtractPath = parentPath;
    await fs.ensureDir(tempExtractPath);

    // Extract all entries to temp folder first
    for (const entry of directory.files) {
      let entryPath = entry.path.replace(/\\/g, "/");

      if (!entryPath || entryPath.startsWith("__MACOSX")) continue;

      let parts = entryPath.split("/").filter(Boolean);

      if (removeRoot) parts.shift(); // remove root folder if single root

      if (!parts.length) continue;

      const finalPath = path.join(tempExtractPath, ...parts);

      if (entry.type === "Directory") {
        await fs.ensureDir(finalPath);
        continue;
      }

      await fs.ensureDir(path.dirname(finalPath));

      await new Promise((resolve, reject) => {
        entry
          .stream()
          .pipe(fs.createWriteStream(finalPath))
          .on("finish", resolve)
          .on("error", reject);
      });
    }
  

    // -------------------------
    // Remove extra root folder if it exists
    // -------------------------
    if (removeRoot) {
      const extraRootFolder = path.join(parentPath, [...topLevelNames][0]);
      if (await fs.pathExists(extraRootFolder)) {
        await fs.remove(extraRootFolder);
        console.log("Deleted extra root folder:", extraRootFolder);
      }
    }
const TAG_TO_REMOVE = new mongoose.Types.ObjectId("69425aacf7dd56fe66fd853a");
const ACCOUNT_ID = req.body.accountId; // or wherever you have it
    // -------------------------
    // Create meta files for all extracted folders/files

    // -------------------------

   // console.log("hi how are you ",tempExtractPath);

      await createMetaForFilesAndFoldersDetailed(tempExtractPath);
    await Account.updateOne(
  { _id: ACCOUNT_ID },
  { $pull: { tags: TAG_TO_REMOVE } }
);
console.log("Tag removed from account:", ACCOUNT_ID);

    res.json({
      success: true,
      message: "ZIP extracted and contents moved successfully",
      targetPath,
    });
  } catch (err) {
    console.error("ZIP extract error:", err);
    res.status(500).json({
      success: false,
      error: "Failed to extract ZIP",
      details: err.message,
    });
  }
};
async function createMetaForFilesAndFoldersDetailed(
  folderPath,
  folderRelativePath = ""
) {
  const items = await fs.readdir(folderPath, { withFileTypes: true });

  const folderName = path.basename(folderPath);
  const currentFolderPath = path
    .join(folderRelativePath, folderName)
    .replace(/\\/g, "/");

  const folderMeta = {
    name: folderName,
    path: currentFolderPath,
    uploadedAt: formatUploadedDate,

    files: [],
    folders: [],
  };

  for (const item of items) {
    const fullPath = path.join(folderPath, item.name);

    if (item.isDirectory()) {
      const subMeta = await createMetaForFilesAndFoldersDetailed(
        fullPath,
        currentFolderPath
      );
      folderMeta.folders.push(subMeta);

      await fs.writeFile(
        path.join(fullPath, `${item.name}.meta.json`),
        JSON.stringify(subMeta, null, 2)
      );
    } else {
      const stat = await fs.stat(fullPath);

      const fileMeta = {
        name: item.name,
        size: stat.size,
        uploadedAt: formatUploadedDate,
        folder: currentFolderPath,
        uploadedBy: "",
        readOnly: false,
        readStatus: false,
        signStatus: "",
        authStatus: "",

      };

      await fs.writeFile(
        fullPath + ".meta.json",
        JSON.stringify(fileMeta, null, 2)
      );
      folderMeta.files.push(fileMeta);
    }
  }

  await fs.writeFile(
    path.join(folderPath, "folder.meta.json"),
    JSON.stringify(folderMeta, null, 2)
  );

  return folderMeta;
}
// ----------------------------------------------
// ?? Extract ZIP while removing Top Parent Folder
// ----------------------------------------------
function extractZipWithoutRoot(buffer, outputPath) {
  return new Promise((resolve, reject) => {
    const zip = unzipper.Parse();

    zip.on("entry", async (entry) => {
      const original = entry.path.replace(/\\/g, "/");
      const clean = original.split("/").slice(1).join("/"); // remove root folder level

      if (!clean) return entry.autodrain();

      const fullPath = path.join(outputPath, clean);

      if (entry.type === "Directory") {
        await fs.ensureDir(fullPath);
        entry.autodrain();
      } else {
        await fs.ensureDir(path.dirname(fullPath));
        entry.pipe(fs.createWriteStream(fullPath));
      }
    });

    zip.on("close", resolve);
    zip.on("error", reject);

    const pass = new stream.PassThrough();
    pass.end(buffer);
    pass.pipe(zip);
  });
}


// --------------------------------------------------
// ?? Remove nested Duplicate Folder (test/test issue)
// --------------------------------------------------
async function removeDoubleFolder(mainPath) {
  const rootItems = await fs.readdir(mainPath);
  if (rootItems.length !== 1) return;  // only flatten if single folder exists

  const first = path.join(mainPath, rootItems[0]);
  if (!(await fs.stat(first)).isDirectory()) return;

  const inside = await fs.readdir(first);

  if (inside.length === 1 && (await fs.stat(path.join(first, inside[0]))).isDirectory()) {
    const nested = path.join(first, inside[0]);
    console.log("? Found double nested folder ? Fixing...");

    await fs.copy(nested, mainPath);
    await fs.remove(first);

    console.log("? Fixed double folder structure");
  }
}

// --------------------------------------------------
// ?? Your original META creation (unchanged)235
// --------------------------------------------------
//async function createMetaForFilesAndFoldersDetailed(folderPath, folderRelativePath = "") {
 // const items = await fs.readdir(folderPath, { withFileTypes: true });

 // const folderName = path.basename(folderPath);
 // const currentFolderPath = path.join(folderRelativePath, folderName).replace(/\\/g, "/");

 // const folderMeta = {
  //  name: folderName,
 //   path: currentFolderPath,
//uploadedAt: formatUploadedDate(),
   // updatedAt: new Date().toISOString(),

 //   files: [],
  //  folders: []
 // };

//  for (const item of items) {
  //  const fullPath = path.join(folderPath, item.name);

  //  if (item.isDirectory()) {
   //   const subMeta = await createMetaForFilesAndFoldersDetailed(fullPath, currentFolderPath);
    //  folderMeta.folders.push(subMeta);

    //  await fs.writeFile(
    //    path.join(fullPath, `${item.name}.meta.json`),
    //    JSON.stringify(subMeta, null, 2)
    //  );

   // } else {
      //const stat = await fs.stat(fullPath);

    //  const fileMeta = {
     //   name: item.name,
     //   size: stat.size,
//uploadedAt: formatUploadedDate(),
      //  uploadedAt: new Date().toISOString(),
   //     folder: currentFolderPath,
     //   uploadedBy: "",
     //   readOnly: false,
      //  readStatus: false,
      //  signStatus: "",
       // authStatus: "",

    //  };

   //   await fs.writeFile(fullPath + ".meta.json", JSON.stringify(fileMeta, null, 2));
   //   folderMeta.files.push(fileMeta);
   // }
 // }

 // await fs.writeFile(
 //   path.join(folderPath, `${folderName}.meta.json`),
  //  JSON.stringify(folderMeta, null, 2)
 // );

 // return folderMeta;
//}


// ============================
// ?? Multer Storage
// ============================

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const folderPath = path.join(BASE_UPLOAD_PATH, req.query.folderPath || "");
    ensureDir(folderPath);
    if (readMeta(folderPath).readOnly)
      return cb(new Error("Folder is read-only"));
    cb(null, folderPath);
  },
  //filename: (req, file, cb) => {
  //  const folderPath = path.join(BASE_UPLOAD_PATH, req.query.folderPath || "");
  //  const fullPath = path.join(folderPath, file.originalname);
  //  if (fs.existsSync(fullPath)) return cb(new Error("File already exists"));
  //  cb(null, file.originalname);
 // },
filename: (req, file, cb) => {
  const folderPath = path.join(BASE_UPLOAD_PATH, req.query.folderPath || "");
  
  let originalName = file.originalname;
  let filename = originalName; 
  let ext = path.extname(originalName);
  let name = path.basename(originalName, ext);

  let counter = 1;
  let fullPath = path.join(folderPath, filename);

  // If file exists ? add (1), (2), (3)...
  while (fs.existsSync(fullPath)) {
    filename = `${name}(${counter})${ext}`;
    fullPath = path.join(folderPath, filename);
    counter++;
  }

  cb(null, filename); // final safe name returned
}

});

// For folder upload (multiple files)
const storageFolder = multer.diskStorage({
  destination: (req, file, cb) => {
    const folderPath = path.join(BASE_UPLOAD_PATH, req.query.folderPath || "");
    const targetPath = path.join(folderPath, path.dirname(file.originalname)); // preserve subfolders
    ensureDir(targetPath);
    if (readMeta(folderPath).readOnly)
      return cb(new Error("Folder is read-only"));
    cb(null, targetPath);
  },
  filename: (req, file, cb) => {
    cb(null, path.basename(file.originalname));
  },
});

//const uploadSingle = multer({ storage: storageSingle });
// Initialize multer
const upload = multer({ storage });
const uploadMultiple = multer({ storage: storageFolder });
// ============================
// ?? File Operations
// ============================

// Single file upload
//const handleFileUpload = [
  //upload.array("files", 20), // ? Accept up to 20 files, or just one if single upload
 // (req, res, next) => {
  //  try {
   //   if (!req.files || req.files.length === 0)
    //    return res.status(400).json({ error: "No file(s) uploaded" });

     // const folderPath = path.join(
     //   BASE_UPLOAD_PATH,
      //  req.query.folderPath || ""
      //);
     // const folderMeta = readMeta(folderPath);
     // folderMeta.files = folderMeta.files || [];

    //  req.files.forEach((file) => {
      //  const fileMeta = {
       //   name: file.originalname,
       //   size: file.size,
       //   uploadedAt: new Date().toISOString(),
       //   folder: req.query.folderPath || "",
       //   uploadedBy: "system",
       //   readOnly: false,
       //   readStatus: false,
       //   signStatus: "",
       //   authStatus: "",
      //  };

      //  folderMeta.files.push(fileMeta);
      //  writeMeta(folderPath, fileMeta, file.filename);
    //  });

   //   writeMeta(folderPath, folderMeta);
    //  req.folderMeta = folderMeta;

   //   next();
   // } catch (err) {
    //  console.error(err);
    //  res.status(500).json({ error: "Internal Server Error" });
  //  }
 // },
//];
//const handleFileUpload = [
  //upload.array("files", 20), // Accept up to 20 files
  //(req, res, next) => {
  //  try {
   //   if (!req.files || req.files.length === 0)
    //    return res.status(400).json({ error: "No file(s) uploaded" });

    //  const folderPath = path.join(BASE_UPLOAD_PATH, req.query.folderPath || "");
    //  const folderMeta = readMeta(folderPath);
    //  folderMeta.files = folderMeta.files || [];

      // Parse selected invoices sent from frontend
   //   let selectedInvoices = [];
   //   if (req.body.invoices) {
      //  try {
      //    selectedInvoices = JSON.parse(req.body.invoices); // Array of invoice IDs
     //   } catch (err) {
      //    console.warn("Failed to parse invoices:", err);
     //   }
    //  }

      // Save invoiceLock in folder metadata
    //  folderMeta.invoiceLock = selectedInvoices;

      // Add uploaded file metadata
   //   req.files.forEach((file) => {
     //   const fileMeta = {
        //  name: file.originalname,
       //   size: file.size,
       //   uploadedAt: new Date().toISOString(),
       //   folder: req.query.folderPath || "",
       //   uploadedBy: "system",
       //   readOnly: false,
       //   readStatus: false,
       //   signStatus: "",
       //   authStatus: "",
       //   invoiceLock: selectedInvoices, // optional: attach invoice IDs to each file as well
      //  };

      //  folderMeta.files.push(fileMeta);
     //   writeMeta(folderPath, fileMeta, file.filename);
    //  });

    //  writeMeta(folderPath, folderMeta);
    //  req.folderMeta = folderMeta;

    //  next();
   // } catch (err) {
    //  console.error(err);
    //  res.status(500).json({ error: "Internal Server Error" });
   // }
  //},
//];
// Load metadata JSON for a file
function loadMetadata(documentPath) {
  const metaPath = path.join(BASE_UPLOAD_PATH, documentPath + ".meta.json");

  if (!fs.existsSync(metaPath)) return null;

  const raw = fs.readFileSync(metaPath, "utf8");
  return { meta: JSON.parse(raw), metaPath };
}

// Save updated metadata to disk
function saveMetadata(metaPath, data) {
  fs.writeFileSync(metaPath, JSON.stringify(data, null, 2), "utf8");
}
const sendEmail= require("../utils/sendEmail.js");
const clientAccount = require("../models/AccountNewModel.js")
const User = require("../models/userModel.js")
//const handleFileUpload = [
 // upload.array("files", 20), // Accept up to 20 files
// async (req, res, next) => {
  //  try {
   //   if (!req.files || req.files.length === 0)
    //    return res.status(400).json({ error: "No file(s) uploaded" });


      // Get accountId sent from frontend
  //  const accountId = req.body.accountId;
   //   console.log("Account ID:", accountId);

      // 1?? Fetch account with admin user populated
   //   let account = null;

   //   if (accountId) {
     //   account = await clientAccount
      //    .findById(accountId)
      //    .populate({
      //      path: "adminUserId",
       //     model: "User",
        //    select: "emailSyncEmail email username",
        //  })  .lean(); 

      //  console.log("Account:", account);
//console.log("account.adminUserId.emailSyncEmail",account.adminUserId.emailSyncEmail)
     // }

      // 2?? Determine email to send notification to
    //  let notifyEmail = null;
   //   if (account?.adminUserId?.emailSyncEmail) {
    //    notifyEmail = account.adminUserId.emailSyncEmail;
   //   }
    //  const folderPath = path.join(BASE_UPLOAD_PATH, req.query.folderPath || "");
    //  const folderMeta = readMeta(folderPath);
    //  folderMeta.files = folderMeta.files || [];

      // Parse selected invoices sent from frontend
    //  let selectedInvoices = [];
    //  if (req.body.invoices) {
     //   try {
     //     selectedInvoices = JSON.parse(req.body.invoices); // Array of invoice IDs
      //  } catch (err) {
      //    console.warn("Failed to parse invoices:", err);
     //   }
    //  }

    //  folderMeta.invoiceLock = selectedInvoices;


      // Save uploaded files and create InvoiceLock entries
   //   for (const file of req.files) {
      //  const fileMeta = {
       //   name: file.originalname,
       //   size: file.size,
       //   uploadedAt: new Date().toISOString(),
       //   folder: req.query.folderPath || "",
        //  uploadedBy: "system",
       //   readOnly: false,
       //   readStatus: false,
       //  signStatus: "",
       //   authStatus: "",
         // invoiceLock: selectedInvoices,
//lockInvoiceStatus: selectedInvoices.length > 0 ? "pendingpayment" : "",
       // };

        // Push file metadata to folder
      //  folderMeta.files.push(fileMeta);
      //  writeMeta(folderPath, fileMeta, file.filename);

        //Insert invoice lock records
      //  for (const invoiceId of selectedInvoices) {
      //    const docPath = path.join(req.query.folderPath || "", file.filename);
       //  const lock = new InvoiceLock({
         //   invoiceId,
          //  documentPath: docPath,
//status: "pendingpayment",
        //  });
         // await lock.save(); // save each lock in DB
       // }
     // }

     // writeMeta(folderPath, folderMeta);
    //  req.folderMeta = folderMeta;
     //   next();
   // } catch (err) {
   // console.error(err);
   //  res.status(500).json({ error: "Internal Server Error" });
  // }
 // },
//];

const nodemailer = require("nodemailer");
require('dotenv').config();
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
const NEW_TAG = {
  tagName: "New",
  tagColour: "#4CAF50",
  isSystemTag: true,
};

const handleFileUpload = [
 upload.array("files", 20), // Accept up to 20 files

  async (req, res, next) => {
    try {
      if (!req.files || req.files.length === 0)
        return res.status(400).json({ error: "No file(s) uploaded" });

      // Get accountId sent from frontend
      const accountId = req.body.accountId;
const senderName = req.body.adminUserName;
      console.log("Account ID:", accountId);
console.log("Sender Name:", senderName);
      // 1?? Fetch account with admin user populated
      let account = null;

      if (accountId) {
        account = await clientAccount
          .findById(accountId)
          .populate({
            path: "adminUserId",
            model: "User",
            select: "emailSyncEmail email username",
          })
          .lean();

        console.log("Account:", account);
        console.log(
          "account.adminUserId.emailSyncEmail",
          account.adminUserId.emailSyncEmail
        );
      }

      // 2?? Determine email to send notification to
      let notifyEmail = null;
      if (account?.adminUserId?.emailSyncEmail) {
        notifyEmail = account.adminUserId.emailSyncEmail;
      }

      const folderPath = path.join(BASE_UPLOAD_PATH, req.query.folderPath || "");
      const folderMeta = readMeta(folderPath);
      folderMeta.files = folderMeta.files || [];

      // Parse selected invoices sent from frontend
      let selectedInvoices = [];
      if (req.body.invoices) {
        try {
          selectedInvoices = JSON.parse(req.body.invoices); // Array of invoice IDs
        } catch (err) {
          console.warn("Failed to parse invoices:", err);
        }
      }

      folderMeta.invoiceLock = selectedInvoices;

      // Save uploaded files and create InvoiceLock entries
      for (const file of req.files) {
        const fileMeta = {
          name: file.originalname,
          size: file.size,
       uploadedAt: formatUploadedDate(),
          folder: req.query.folderPath || "",
         // uploadedBy: account.accountName,
uploadedBy: account?.accountName || senderName || "Unknown Sender",
          readOnly: false,
          readStatus: false,
          signStatus: "",
          authStatus: "",
          invoiceLock: selectedInvoices,
          lockInvoiceStatus: selectedInvoices.length > 0 ? "pendingpayment" : "",
   tags: [],
newTags:[],

        };
 // ? Add "New" tag only if accountId exists
  if (accountId) {
    fileMeta.tags.push({
      tagName: "New",
      tagColour: "#4CAF50", // green (you can change)
      isSystemTag: true,    // optional but useful
    });
  }

if (!accountId) {
  fileMeta.newTags.push({
    tagName: "New",
    tagColour: "#4CAF50",
    isSystemTag: true,
  });
}

        // Push file metadata to folder
        folderMeta.files.push(fileMeta);
        writeMeta(folderPath, fileMeta, file.filename);

        // Insert invoice lock records
        for (const invoiceId of selectedInvoices) {
          const docPath = path.join(req.query.folderPath || "", file.filename);
          const lock = new InvoiceLock({
            invoiceId,
            documentPath: docPath,
            status: "pendingpayment",
          });
          await lock.save(); // save each lock in DB
        }
      }

      // Write folder meta
      writeMeta(folderPath, folderMeta);
      req.folderMeta = folderMeta;

      // 3?? Send email notification using Nodemailer
     if (notifyEmail) {

//console.log("notifyEmail",notifyEmail)
       //  Configure transporter
        const transporter = nodemailer.createTransport({
          service: "gmail",
        auth: {
         user: process.env.EMAIL,
          pass: process.env.EMAIL_PASSWORD,
       },
        tls: {
         rejectUnauthorized: false // Only for development
        },  logger: true,
          debug: true
        });
//transporter.on('log', console.log)
const uploadedFileNames = req.files.map(f => f.originalname).join(", ");
const attachments = req.files.map(file => ({
  filename: file.originalname,     // Name shown in email
  path: file.path,                 // Absolute/relative path on server
}));

        // Prepare email
        const mailOptions = {
          from: `"SNP Taxes" <${process.env.SMTP_USER}>`,
          to: notifyEmail,
          subject: `#${account._id} New Document Uploaded by ${account.accountName}`,
                   html: `              <p> Document Uploaded by ${account.accountName}</p>
       `,
attachments,
       };

        // Send email
        await transporter.sendMail(mailOptions);
        console.log("Notification email sent to:", notifyEmail);
      }

      next();

//return res.status(200).json({
        //  message: "mail send",

     // })

    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Internal Server Error" });
    }
  },
];





// Folder upload
const handleFolderUpload = [
  uploadMultiple.array("files"),
  (req, res) => {
    try {
      if (!req.files || req.files.length === 0)
        return res.status(400).json({ error: "No files uploaded" });

      const folderPath = path.join(
        BASE_UPLOAD_PATH,
        req.query.folderPath || ""
      );
      const folderMeta = readMeta(folderPath);
      folderMeta.files = folderMeta.files || [];

      req.files.forEach((file) => {
        const fileMeta = {
          name: file.originalname,
          //storedName: file.filename,
          size: file.size,
        uploadedAt: formatUploadedDate(),
          folder: req.query.folderPath || "",
          uploadedBy: "",
          readOnly: false,
          readStatus: false,
          signStatus: "",
          authStatus: "",
        };
        folderMeta.files.push(fileMeta);
        writeMeta(folderPath, fileMeta, file.filename);
      });

      writeMeta(folderPath, folderMeta);

      res.status(201).json({
        message: "Folder uploaded successfully",
        files: req.files,
        folderMeta,
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Internal Server Error" });
    }
  },
];
// ============================
// ?? Folder Operations
// ============================
const createFolder = (req, res) => {
  try {
    const {
      name,
      parentPath = "",
      accountId,
      readOnly = false,
      invoiceId = null,
      readStatus = false,
      signStatus = "",
      authStatus = "",
    } = req.body;

    if (!name) return res.status(400).json({ error: "Folder name required" });

    if (!BASE_UPLOAD_PATH)
      return res.status(500).json({ error: "BASE_UPLOAD_PATH missing" });

    let parentFolder;

    // Creating under root (account folder)
    if (!parentPath) {
      if (!accountId)
        return res.status(400).json({ error: "accountId required" });

      parentFolder = path.join(BASE_UPLOAD_PATH, accountId);

      if (!fs.existsSync(parentFolder)) {
        fs.mkdirSync(parentFolder, { recursive: true });
      }
    } else {
      // Creating inside an existing folder
      parentFolder = path.join(BASE_UPLOAD_PATH, parentPath);

      if (!fs.existsSync(parentFolder)) {
        return res.status(404).json({ error: "Parent folder not found" });
      }
    }

    const newFolderPath = path.join(parentFolder, name);

    if (fs.existsSync(newFolderPath))
      return res.status(400).json({ error: "Folder already exists" });

    fs.mkdirSync(newFolderPath, { recursive: true });

    const metaData = {
      name,
      path: path.relative(BASE_UPLOAD_PATH, newFolderPath),
      createdAt: new Date().toISOString(),
uploadedAt: formatUploadedDate(),
      readOnly,
      invoiceId,
      createdBy: "system",
      files: [],
      readStatus,
      signStatus,
      authStatus,

    };

    writeMeta(newFolderPath, metaData);

    res.status(201).json({ message: "Folder created", metaData });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};
const moveItem = async (req, res) => {
  try {
    const { sourcePath, destinationPath } = req.body;
    if (!sourcePath || !destinationPath)
      return res.status(400).json({ error: "Source and destination required" });

    const srcFull = path.join(BASE_UPLOAD_PATH, sourcePath);
    const destFull = path.join(BASE_UPLOAD_PATH, destinationPath);

    if (!fs.existsSync(srcFull))
      return res.status(404).json({ error: "Source not found" });
    if (!fs.existsSync(destFull))
      return res.status(404).json({ error: "Destination folder not found" });

   // const itemName = path.basename(srcFull);
  //  const targetPath = path.join(destFull, itemName);

  //  if (fs.existsSync(targetPath))
    //  return res
    //    .status(400)
     //   .json({ error: "Item already exists at destination" });
const itemName = path.basename(srcFull);

const targetPath = fs.existsSync(path.join(destFull, itemName))
  ? getUniquePath(destFull, itemName)
  : path.join(destFull, itemName);

const finalName = path.basename(targetPath);

    const isDirectory = fs.lstatSync(srcFull).isDirectory();

    // Try moving or copying+removing if across drives
    try {
      fs.renameSync(srcFull, targetPath);
    } catch (err) {
      if (err.code === "EXDEV" || err.code === "EPERM") {
        await fse.copy(srcFull, targetPath);
        await fse.remove(srcFull);
      } else {
        throw err;
      }
    }

    // ------------------------------
    // Recursive meta updater (for folders)
    // ------------------------------
    const updateMetaRecursive = (dir) => {
      const folderMeta = readMeta(dir);
      folderMeta.updatedAt = new Date().toISOString();
      folderMeta.path = path
        .relative(BASE_UPLOAD_PATH, dir)
        .replace(/\\/g, "/");
      folderMeta.name = path.basename(dir);
      writeMeta(dir, folderMeta);

      const entries = fs.readdirSync(dir);
      for (const entry of entries) {
        const fullPath = path.join(dir, entry);
        if (fs.lstatSync(fullPath).isDirectory()) {
          updateMetaRecursive(fullPath);
        } else {
          const fileMeta = readMeta(dir, entry);
          if (Object.keys(fileMeta).length) {
            fileMeta.path = path
              .relative(BASE_UPLOAD_PATH, fullPath)
              .replace(/\\/g, "/");
            fileMeta.updatedAt = new Date().toISOString();
            writeMeta(dir, fileMeta, entry);
          }
        }
      }
    };

    // ------------------------------
    // If folder: update all child metas
    // ------------------------------
    if (isDirectory) {
      updateMetaRecursive(targetPath);
    } else {
      // ------------------------------
      // If single file: move meta file too
      // ------------------------------
      const srcParent = path.dirname(srcFull);
      const destParent = path.dirname(targetPath);
      const fileName = path.basename(srcFull);
      const oldMetaPath = path.join(srcParent, `${fileName}.meta.json`);
      const newMetaPath = path.join(destParent, `${fileName}.meta.json`);

      if (fs.existsSync(oldMetaPath)) {
        try {
          // Move the meta file
          fs.renameSync(oldMetaPath, newMetaPath);
        } catch (err) {
          if (err.code === "EXDEV" || err.code === "EPERM") {
            await fse.copy(oldMetaPath, newMetaPath);
            await fse.remove(oldMetaPath);
          } else {
            throw err;
          }
        }

        // Update meta content
        const fileMeta = JSON.parse(fs.readFileSync(newMetaPath, "utf8"));
        fileMeta.path = path
          .relative(BASE_UPLOAD_PATH, targetPath)
          .replace(/\\/g, "/");
        fileMeta.updatedAt = new Date().toISOString();
        writeMeta(destParent, fileMeta, fileName);
      } else {
        // If no meta file existed — create one
        const stats = fs.statSync(targetPath);
        const newFileMeta = {
          name: fileName,
          path: path.relative(BASE_UPLOAD_PATH, targetPath).replace(/\\/g, "/"),
          size: stats.size,
          createdAt: stats.birthtime,
          updatedAt: new Date().toISOString(),
          readOnly: false,
          readStatus: false,
          signStatus: "",
          authStatus: "",

        };
        writeMeta(destParent, newFileMeta, fileName);
      }
    }

    res.status(200).json({
      message: `${isDirectory ? "Folder" : "File"} moved successfully`,
      newPath: path.relative(BASE_UPLOAD_PATH, targetPath).replace(/\\/g, "/"),
    });
  } catch (err) {
    console.error("Error moving item:", err);
    res.status(500).json({
      error: "Failed to move item",
      details: err.message,
    });
  }
};

module.exports = { moveItem };
const archiver = require("archiver");

//const downloadItems = async (req, res) => {
 // try {
   // let { paths } = req.body;

   // if (!paths) {
   //   return res.status(400).json({ error: "paths is required" });
   // }

    // Normalize to array
  //  if (!Array.isArray(paths)) paths = [paths];

  //  const absolutePaths = paths.map((p) =>
  //    path.join(BASE_UPLOAD_PATH, p)
  //  );

    // Validate paths
  //  for (const p of absolutePaths) {
   //   if (!fs.existsSync(p)) {
    //    return res.status(404).json({ error: `Not found: ${p}` });
   //   }
  //  }

    // ------------------------------------------------
    // Case 1: Single file ? direct download
    // ------------------------------------------------
   // if (
   //   absolutePaths.length === 1 &&
   //   fs.lstatSync(absolutePaths[0]).isFile()
  //  ) {
    //  const filePath = absolutePaths[0];
   //   const fileName = path.basename(filePath);

    //  res.setHeader(
      //  "Content-Disposition",
      //  `attachment; filename="${fileName}"`
     // );
     // res.setHeader("Content-Type", "application/octet-stream");

    //  return fs.createReadStream(filePath).pipe(res);
  //  }

    // ------------------------------------------------
    // Case 2: Folder OR Multiple items ? ZIP
    // ------------------------------------------------
  //  res.setHeader(
   //   "Content-Disposition",
    //  `attachment; filename="download.zip"`
  //  );
  //  res.setHeader("Content-Type", "application/zip");

  //  const archive = archiver("zip", { zlib: { level: 9 } });
  //  archive.pipe(res);

  //  for (const fullPath of absolutePaths) {
  //    const stat = fs.lstatSync(fullPath);

     // if (stat.isDirectory()) {
      //  archive.directory(
       //   fullPath,
       //   path.basename(fullPath)
      //  );
    //  } else {
     //   archive.file(fullPath, {
       //   name: path.basename(fullPath),
      //  });
    //  }
  //  }

  //  await archive.finalize();
//  } catch (err) {
  //  console.error("Download error:", err);
   // res
     // .status(500)
     // .json({ error: "Failed to download", details: err.message });
 // }
//};

// -------------------------------
// ?? Helper: remove nested paths
// -------------------------------
const removeNestedPaths = (paths) => {
  return paths.filter((p, index) => {
    return !paths.some(
      (other, i) =>
        i !== index &&
        p.startsWith(other + path.sep)
    );
  });
};

// -------------------------------
// ?? Helper: block meta files
// -------------------------------
const isMetaFile = (filePath) => {
  return filePath.endsWith(".meta.json");
};

// -------------------------------
// ?? Download controller
// -------------------------------
const downloadItems = async (req, res) => {
  try {
    let { paths } = req.body;

    if (!paths) {
      return res.status(400).json({ error: "paths is required" });
    }

    if (!Array.isArray(paths)) paths = [paths];

    // ?? Remove child files if parent folder is selected
    paths = removeNestedPaths(paths);

    // ?? Convert to absolute paths
    const absolutePaths = paths.map((p) =>
      path.join(BASE_UPLOAD_PATH, p)
    );

    // -------------------------------
    // ?? Validate paths
    // -------------------------------
    for (const p of absolutePaths) {
      if (!fs.existsSync(p)) {
        return res.status(404).json({ error: `Not found: ${p}` });
      }

      if (isMetaFile(p)) {
        return res
          .status(403)
          .json({ error: "Meta files cannot be downloaded" });
      }
    }

    // -------------------------------
    // ?? Single FILE ? direct download
    // -------------------------------
    if (
      absolutePaths.length === 1 &&
      fs.lstatSync(absolutePaths[0]).isFile()
    ) {
      const filePath = absolutePaths[0];

      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${path.basename(filePath)}"`
      );
      res.setHeader("Content-Type", "application/octet-stream");

      return fs.createReadStream(filePath).pipe(res);
    }

    // -------------------------------
    // ?? Multiple or folder ? ZIP
    // -------------------------------
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="download.zip"`
    );
    res.setHeader("Content-Type", "application/zip");

    const archive = archiver("zip", {
      zlib: { level: 9 }
    });

    archive.on("error", (err) => {
      throw err;
    });

    archive.pipe(res);

    // -------------------------------
    // ?? Add paths safely
    // -------------------------------
    for (const fullPath of absolutePaths) {
      const stat = fs.lstatSync(fullPath);
      const zipRootName = path.basename(fullPath);

      if (stat.isDirectory()) {
        archive.directory(
          fullPath,
          zipRootName,
          (entry) => {
            if (entry.name.endsWith(".meta.json")) {
              return false;
            }
            return entry;
          }
        );
      } else {
        archive.file(fullPath, {
          name: zipRootName
        });
      }
    }

    await archive.finalize();
  } catch (err) {
    console.error("Download error:", err);
    res.status(500).json({
      error: "Failed to download",
      details: err.message
    });
  }
};
module.exports = { downloadItems };
const renameItem = async (req, res) => {
  try {
    const { currentPath, newName } = req.body;
    if (!currentPath || !newName)
      return res
        .status(400)
        .json({ error: "Current path and new name are required" });

    const srcFull = path.join(BASE_UPLOAD_PATH, currentPath);
    if (!fs.existsSync(srcFull))
      return res.status(404).json({ error: "Source not found" });

    const parentDir = path.dirname(srcFull);
    const destFull = path.join(parentDir, newName);
    if (fs.existsSync(destFull))
      return res
        .status(400)
        .json({ error: "A file/folder with new name exists" });

    const isDirectory = fs.lstatSync(srcFull).isDirectory();

    // Rename folder/file
    try {
      fs.renameSync(srcFull, destFull);
    } catch (err) {
      if (err.code === "EXDEV" || err.code === "EPERM") {
        await fse.copy(srcFull, destFull);
        await fse.remove(srcFull);
      } else {
        throw err;
      }
    }

    // ------------------------------
    // Recursive meta update function
    // ------------------------------
    const updateMetaRecursive = (dir) => {
      const folderMeta = readMeta(dir);
      Object.assign(folderMeta, { updatedAt: new Date().toISOString() });
      folderMeta.name = path.basename(dir);
      folderMeta.path = path
        .relative(BASE_UPLOAD_PATH, dir)
        .replace(/\\/g, "/");
      writeMeta(dir, folderMeta);

      const entries = fs.readdirSync(dir);
      for (const entry of entries) {
        const fullPath = path.join(dir, entry);
        if (fs.lstatSync(fullPath).isDirectory()) {
          updateMetaRecursive(fullPath);
        } else {
          const fileMeta = readMeta(dir, entry);
          if (Object.keys(fileMeta).length) {
            fileMeta.path = path
              .relative(BASE_UPLOAD_PATH, fullPath)
              .replace(/\\/g, "/");
            fileMeta.updatedAt = new Date().toISOString();
            writeMeta(dir, fileMeta, entry);
          }
        }
      }
    };

    if (isDirectory) {
      updateMetaRecursive(destFull);
    } else {
      // ? Single file: robust meta update
      const oldFileName = path.basename(currentPath);
      const newFileName = newName;

      let fileMeta = readMeta(parentDir, oldFileName);

      if (Object.keys(fileMeta).length === 0) {
        // fallback: maybe old meta is missing
        fileMeta = {};
      }

      // Preserve existing status fields and other meta
      fileMeta.name = newFileName;
      fileMeta.path = path
        .relative(BASE_UPLOAD_PATH, destFull)
        .replace(/\\/g, "/");
      fileMeta.updatedAt = new Date().toISOString();

      writeMeta(parentDir, fileMeta, newFileName);

      // Remove old meta file if exists
      const oldMetaPath = path.join(parentDir, `${oldFileName}.meta.json`);
      if (fs.existsSync(oldMetaPath)) fs.unlinkSync(oldMetaPath);
    }

    res.status(200).json({
      message: `${isDirectory ? "Folder" : "File"} renamed successfully`,
      newPath: path.relative(BASE_UPLOAD_PATH, destFull).replace(/\\/g, "/"),
    });
  } catch (err) {
    console.error("Error renaming item:", err);
    res
      .status(500)
      .json({ error: "Failed to rename item", details: err.message });
  }
};

// ============================
// ?? Update File/Folder Status (readStatus, signStatus, authStatus)
// ============================
//const updateStatus = (req, res) => {
 // try {
  //  const { targetPath, status } = req.body;
    // status should be an object like { readStatus: true, signStatus: false, authStatus: true }
   // if (!targetPath || !status)
     // return res.status(400).json({ error: "targetPath and status required" });

   // const fullPath = path.join(BASE_UPLOAD_PATH, targetPath);
  //  if (!fs.existsSync(fullPath))
     // return res.status(404).json({ error: "File or folder not found" });

   // const isDirectory = fs.lstatSync(fullPath).isDirectory();

  //  const updateMetaRecursive = (dir) => {
      // Update folder meta
    //  const folderMeta = readMeta(dir);
     // Object.assign(folderMeta, status);
     // folderMeta.updatedAt = new Date().toISOString();
    //  writeMeta(dir, folderMeta);

      // Update child files/folders
    //  const entries = fs.readdirSync(dir);
    //  for (const entry of entries) {
     //   const entryPath = path.join(dir, entry);
      //  if (fs.lstatSync(entryPath).isDirectory()) {
       //   updateMetaRecursive(entryPath);
     //   } else {
        //  const fileMeta = readMeta(dir, entry);
        //  if (Object.keys(fileMeta).length) {
          //  Object.assign(fileMeta, status);
          //  fileMeta.updatedAt = new Date().toISOString();
           // writeMeta(dir, fileMeta, entry);
          //}
       // }
      //}
   // };

   // if (isDirectory) {
   //  updateMetaRecursive(fullPath);
  //  } else {
      // Single file
    //  const parentDir = path.dirname(fullPath);
    //  const fileName = path.basename(fullPath);
    //  const fileMeta = readMeta(parentDir, fileName);
   //   if (Object.keys(fileMeta).length) {
      //  Object.assign(fileMeta, status);
      //  fileMeta.updatedAt = new Date().toISOString();
       // writeMeta(parentDir, fileMeta, fileName);
     // }
   // }

   // res.json({
    //  message: `${isDirectory ? "Folder" : "File"} status updated successfully`,
    //  status,
   // });
 // } catch (err) {
  //  console.error("Error updating status:", err);
   // res
    //  .status(500)
    //  .json({ error: "Failed to update status", details: err.message });
 // }
//};

const updateStatus = (req, res) => {
  try {
    const { targetPath, status } = req.body;

    if (!targetPath || !status)
      return res.status(400).json({ error: "targetPath and status required" });

    const fullPath = path.join(BASE_UPLOAD_PATH, targetPath);
    if (!fs.existsSync(fullPath))
      return res.status(404).json({ error: "File or folder not found" });

    const isDirectory = fs.lstatSync(fullPath).isDirectory();

    const applyMetaUpdate = (meta) => {
      Object.assign(meta, status);            // <--- add all fields from status
      meta.updatedAt = new Date().toISOString();
      return meta;
    };

    const updateMetaRecursive = (dir) => {
      let folderMeta = readMeta(dir);
      folderMeta = applyMetaUpdate(folderMeta);
      writeMeta(dir, folderMeta);

      const entries = fs.readdirSync(dir);

      for (const entry of entries) {
        const entryPath = path.join(dir, entry);

        if (fs.lstatSync(entryPath).isDirectory()) {
          updateMetaRecursive(entryPath);
        } else {
          let fileMeta = readMeta(dir, entry);
          if (Object.keys(fileMeta).length) {
            fileMeta = applyMetaUpdate(fileMeta);
            writeMeta(dir, fileMeta, entry);
          }
        }
      }
    };

    if (isDirectory) {
      updateMetaRecursive(fullPath);
    } else {
      const parentDir = path.dirname(fullPath);
      const fileName = path.basename(fullPath);

      let fileMeta = readMeta(parentDir, fileName);
      if (Object.keys(fileMeta).length) {
        fileMeta = applyMetaUpdate(fileMeta);
        writeMeta(parentDir, fileMeta, fileName);
      }
    }

    res.json({
      message: `${isDirectory ? "Folder" : "File"} status updated successfully`,
      status
    });

  } catch (err) {
    console.error("Error updating status:", err);
    res.status(500).json({ error: "Failed to update status" });
  }
};


module.exports = { updateStatus };
//const updateReadOnlyRecursively = (dirPath, readOnly) => {
  // update current folder/file meta
  //const meta = readMeta(dirPath);
 // meta.readOnly = readOnly;
 // meta.updatedAt = new Date().toISOString();
 // writeMeta(dirPath, meta);

  // if it's a file, stop here
 // const stat = fs.statSync(dirPath);
 // if (!stat.isDirectory()) return;

  // loop through children
 // const items = fs.readdirSync(dirPath);

 // for (const item of items) {
  //  const childPath = path.join(dirPath, item);
  //  updateReadOnlyRecursively(childPath, readOnly);
  //}
//};
const updateFileReadOnly = (fileFullPath, readOnly) => {
  const folderPath = path.dirname(fileFullPath);
  const fileName = path.basename(fileFullPath);

  const meta = readMeta(folderPath, fileName) || {};
  meta.readOnly = readOnly;
  meta.updatedAt = new Date().toISOString();

  writeMeta(folderPath, meta, fileName);
};
const updateFolderReadOnly = (folderPath, readOnly) => {
  const meta = readMeta(folderPath) || {};
  meta.readOnly = readOnly;
  meta.updatedAt = new Date().toISOString();

  writeMeta(folderPath, meta);
};

const updateReadOnlyRecursively = (targetPath, readOnly) => {
  const stat = fs.lstatSync(targetPath);

  // ?? FILE
  if (stat.isFile()) {
    updateFileReadOnly(targetPath, readOnly);
    return;
  }

  // ?? FOLDER
  updateFolderReadOnly(targetPath, readOnly);

  const items = fs.readdirSync(targetPath);

  for (const item of items) {
    // ? skip meta files
    if (item.endsWith(".meta.json")) continue;

    const childPath = path.join(targetPath, item);
    updateReadOnlyRecursively(childPath, readOnly);
  }
};


//const setReadOnly = (req, res) => {
 // try {
  //  const { folderPath, readOnly } = req.body;
  //  const fullPath = path.join(BASE_UPLOAD_PATH, folderPath);
  //  if (!fs.existsSync(fullPath))
  //    return res.status(404).json({ error: "Folder not found" });

  //  const meta = readMeta(fullPath);
  //  meta.readOnly = readOnly;
  //  meta.updatedAt = new Date().toISOString();
  //  writeMeta(fullPath, meta);

  //  res.json({ message: `Folder ${readOnly ? "locked" : "unlocked"}`, meta });
  //} catch (err) {
  //  console.error(err);
  //  res.status(500).json({ error: "Internal Server Error" });
 // }
//};

const setReadOnly = (req, res) => {
  try {
    const { folderPath, readOnly } = req.body;
    const fullPath = path.join(BASE_UPLOAD_PATH, folderPath);

    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ error: "Folder not found" });
    }

    updateReadOnlyRecursively(fullPath, readOnly);

    res.json({
      message: `Folder and contents ${readOnly ? "locked" : "unlocked"} successfully`,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};


/**
 * ?? Set File Read-Only Status
 *
 */
const setFileReadOnly = (req, res) => {
  try {
    const { filePath, readOnly } = req.body;
    const fullPath = path.join(BASE_UPLOAD_PATH, filePath);
    const folderPath = path.dirname(fullPath);
    const fileName = path.basename(fullPath);

    if (!fs.existsSync(fullPath) || !fs.lstatSync(fullPath).isFile()) {
      return res.status(404).json({ error: "File not found" });
    }

    // ? Use your existing readMeta/writeMeta helpers with fileName argument
    const meta = readMeta(folderPath, fileName);
    meta.readOnly = readOnly;
    meta.updatedAt = new Date().toISOString();

    writeMeta(folderPath, meta, fileName);

    res.json({
      message: `File ${readOnly ? "locked" : "unlocked"}`,
      meta,
    });
  } catch (err) {
    console.error("Error in setFileReadOnly:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

/**
 * ??? Delete File or Folder (Universal)
 * Handles both files and folders + associated .meta.json
 */
//const deleteItem = (req, res) => {
//  try {
  //  const { targetPath } = req.body;
  //  if (!targetPath)
   //   return res
    //    .status(400)
     //   .json({ success: false, message: "targetPath required" });

  //  const fullPath = path.join(BASE_UPLOAD_PATH, targetPath);

 //   if (!fs.existsSync(fullPath)) {
  //    return res
   //     .status(404)
   //     .json({ success: false, message: "File or folder not found" });
   // }

  //  const stats = fs.statSync(fullPath);

    // ================
    // 1?? DELETE FILE/FOLDER
    // ================
  //  if (stats.isDirectory()) {
   //   fs.rmSync(fullPath, { recursive: true, force: true });

      // Delete folder metadata file if exists
   //   const folderMetaPath = path.join(
    //    path.dirname(fullPath),
    //    `${path.basename(fullPath)}.meta.json`
    //  );
   //   if (fs.existsSync(folderMetaPath)) fs.unlinkSync(folderMetaPath);

      // Remove this folder from parent metadata
   //   removeFromParentMetadata(fullPath);

    //  return res.json({
     //   success: true,
      //  message: "Folder and metadata deleted successfully",
    //  });
   // } else {
   //   fs.unlinkSync(fullPath);

      // Delete file metadata file if exists
    //  const metaFilePath = path.join(
     //   path.dirname(fullPath),
      //  `${path.basename(fullPath)}.meta.json`
    //  );
     // if (fs.existsSync(metaFilePath)) fs.unlinkSync(metaFilePath);

      // Remove file from parent metadata
    //  removeFromParentMetadata(fullPath);

    //  return res.json({
      //  success: true,
      //  message: "File and metadata deleted successfully",
    //  });
   // }
 // } catch (err) {
  //  console.error("? Error in deleteItem:", err);
  //  return res
   //   .status(500)
    //  .json({ success: false, message: "Internal Server Error" });
 // }
//};

//TRASH FOLDER/FILE
const getMetaFilePath = (fullPath, isDirectory) => {
  if (isDirectory) {
    const folderName = path.basename(fullPath);
    return path.join(fullPath, "folder.meta.json");
  }
  return `${fullPath}.meta.json`;
};

const updateExistingMetaAsTrashed = (metaFilePath, itemPath,trashedBy) => {
  if (!fs.existsSync(metaFilePath)) {
    console.warn("?? Meta not found, skipping:", metaFilePath);
    return;
  }

  const meta = JSON.parse(fs.readFileSync(metaFilePath, "utf8"));

  meta.trashed = true;
  meta.trash = {
    path: itemPath,
    trashedAt: new Date().toISOString(),
trashedBy:trashedBy
  };

  fs.writeFileSync(metaFilePath, JSON.stringify(meta, null, 2));
};
const trashFolderRecursively = (folderPath, relativePath,trashedBy) => {
  const folderMetaPath = getMetaFilePath(folderPath, true);
  updateExistingMetaAsTrashed(folderMetaPath, relativePath,trashedBy);

  const children = fs.readdirSync(folderPath);

  for (const child of children) {
    const childFullPath = path.join(folderPath, child);
    const childRelativePath = path.join(relativePath, child);
    const stat = fs.statSync(childFullPath);

    if (stat.isDirectory()) {
      trashFolderRecursively(childFullPath, childRelativePath,trashedBy);
    } 
//else {
   //   const fileMetaPath = getMetaFilePath(childFullPath, false);
  //    updateExistingMetaAsTrashed(fileMetaPath, childRelativePath);
  //  }
  }
};
const trashItems = async (req, res) => {
  try {
    const { targetPath ,trashedBy } = req.body;
    if (!targetPath)
      return res.status(400).json({ success: false, message: "targetPath required" });
console.log("trash targetpath",targetPath)
    const fullPath = path.join(BASE_UPLOAD_PATH, targetPath);
    if (!fs.existsSync(fullPath))
      return res.status(404).json({ success: false, message: "Not found" });

    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      trashFolderRecursively(fullPath, targetPath,trashedBy);
   //   removeFromParentMetadata(fullPath); // optional
      return res.json({ success: true, message: "Folder moved to trash" });
    } else {
      const fileMetaPath = getMetaFilePath(fullPath, false);
      updateExistingMetaAsTrashed(fileMetaPath, targetPath,trashedBy);
     // removeFromParentMetadata(fullPath); // optional
      return res.json({ success: true, message: "File moved to trash" });
    }
  } catch (err) {
    console.error("? trashItems error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to move item to trash",
    });
  }
};

// Bulk Trash API
const bulkTrashItems = async (req, res) => {
  try {
    const { targetPaths,trashedBy } = req.body;

    if (!targetPaths || !Array.isArray(targetPaths) || targetPaths.length === 0) {
      return res.status(400).json({ success: false, message: "targetPaths required" });
    }

    const trashedItems = [];
    const failedItems = [];

    for (const targetPath of targetPaths) {
      try {
        const fullPath = path.join(BASE_UPLOAD_PATH, targetPath);

        if (!fs.existsSync(fullPath)) {
          failedItems.push({ path: targetPath, error: "Not found" });
          continue;
        }

        const stat = fs.statSync(fullPath);

        if (stat.isDirectory()) {
          trashFolderRecursively(fullPath, targetPath,trashedBy);
        } else {
          const fileMetaPath = getMetaFilePath(fullPath, false);
          updateExistingMetaAsTrashed(fileMetaPath, targetPath,trashedBy);
        }

        trashedItems.push(targetPath);
      } catch (err) {
        console.error("Error trashing item:", targetPath, err);
        failedItems.push({ path: targetPath, error: err.message });
      }
    }

    return res.json({
      success: true,
      message: "Bulk trash operation completed",
      trashedItems,
      failedItems,
    });
  } catch (err) {
    console.error("? bulkTrashItems error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to bulk trash items",
    });
  }
};
// DELETE FILE / FOLDER
const deleteItem = async (req, res) => {
  try {
    const { targetPath } = req.body;
    if (!targetPath)
      return res.status(400).json({ success: false, message: "targetPath required" });
console.log("targetPath ",targetPath )
    const fullPath = path.join(BASE_UPLOAD_PATH, targetPath);

    if (!fs.existsSync(fullPath)) {
      return res
        .status(404)
        .json({ success: false, message: "File or folder not found" });
    }

    const stats = fs.statSync(fullPath);

    // ?? READ METADATA BEFORE DELETING FILE
    const metaFilePath = path.join(
      path.dirname(fullPath),
      `${path.basename(fullPath)}.meta.json`
    );

    let metaData = null;
    if (fs.existsSync(metaFilePath)) {
      metaData = JSON.parse(fs.readFileSync(metaFilePath, "utf8"));
    }

    // ================
    // ?? DELETE FILE OR FOLDER
    // ================
    if (stats.isDirectory()) {
      fs.rmSync(fullPath, { recursive: true, force: true });

      // delete folder metadata
      const folderMetaFile = `${fullPath}.meta.json`;
      if (fs.existsSync(folderMetaFile)) fs.unlinkSync(folderMetaFile);

      removeFromParentMetadata(fullPath);

      // ?? ALSO DELETE RELATED DB RECORDS FOR EVERY SUBFILE
      if (metaData) {
        await deleteLinkedDBRecords(metaData);
      }

      return res.json({
        success: true,
        message: "Folder and metadata deleted successfully",
      });
    } else {
      fs.unlinkSync(fullPath);

      // delete file metadata
      if (fs.existsSync(metaFilePath)) fs.unlinkSync(metaFilePath);

      removeFromParentMetadata(fullPath);

      // ?? DELETE RELATED DB RECORDS
      if (metaData) {
        await deleteLinkedDBRecords(metaData);
      }

      return res.json({
        success: true,
        message: "File and metadata deleted successfully",
      });
    }
  } catch (err) {
    console.error("? Error in deleteItem:", err);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};
async function deleteLinkedDBRecords(meta) {
  try {
    // Delete e-sign request
    if (meta.esignRequestId) {
      await EsignRequests.findByIdAndDelete(meta.esignRequestId);
      console.log("??? Deleted Esign Request:", meta.esignRequestId);
    }

    // Delete approval request  
    if (meta.approvalId) {
      await Approvals.findByIdAndDelete(meta.approvalId);
      console.log("??? Deleted Approval:", meta.approvalId);
    }

  // ?? Delete InvoiceLock using invoiceId stored in invoiceLock array
    if (meta.invoiceLock) {
      if (Array.isArray(meta.invoiceLock)) {
        for (const invoiceId of meta.invoiceLock) {
          const result = await InvoiceLock.deleteMany({ invoiceId });
          console.log(`??? Deleted InvoiceLock for invoiceId ${invoiceId}`, result);
        }
      } else {
        // If accidentally stored as single string
        await InvoiceLock.deleteMany({ invoiceId: meta.invoiceLock });
        console.log(`??? Deleted InvoiceLock for invoiceId ${meta.invoiceLock}`);
      }
    }

  } catch (err) {
    console.error("? Error deleting linked DB records:", err);
  }
}


// ========================
// ?? Helper: Remove from Parent Metadata
// ========================
function removeFromParentMetadata(fullPath) {
  try {
    const parentDir = path.dirname(fullPath);
    const parentMetaPath = path.join(parentDir, "folder.meta.json");

    if (fs.existsSync(parentMetaPath)) {
      const metaData = JSON.parse(fs.readFileSync(parentMetaPath, "utf8"));
      const baseName = path.basename(fullPath);

      // remove from "files" if it's there
      if (metaData.files && Array.isArray(metaData.files)) {
        const updatedFiles = metaData.files.filter(
          (f) => f.name !== baseName
        );
        metaData.files = updatedFiles;
      }

      // remove from "folders" if you also track subfolders
      if (metaData.folders && Array.isArray(metaData.folders)) {
        const updatedFolders = metaData.folders.filter(
          (f) => f.name !== baseName
        );
        metaData.folders = updatedFolders;
      }

      fs.writeFileSync(
        parentMetaPath,
        JSON.stringify(metaData, null, 2),
        "utf8"
      );

      console.log(`? Removed ${baseName} from parent folder metadata`);
    }
  } catch (err) {
    console.error("?? Error updating parent metadata:", err);
  }
}

// ============================
// ?? List Folder Contents
// ============================
const listFolderContent = (req, res) => {
  try {
    const folderPath = path.join(BASE_UPLOAD_PATH, req.query.folderPath || "");
    if (!fs.existsSync(folderPath))
      return res.status(404).json({ error: "Folder not found" });
console.log("folderPath ",folderPath )
    const entries = fs.readdirSync(folderPath);
    const items = entries
      .filter((f) => !f.endsWith(".meta.json"))
      .map((name) => {
        const fullPath = path.join(folderPath, name);
        const isDir = fs.statSync(fullPath).isDirectory();
        const meta = readMeta(fullPath);
        return {
          name,
          type: isDir ? "folder" : "file",
          path: path.relative(BASE_UPLOAD_PATH, fullPath),
          ...meta,
        };
      });

    res.json({ items });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

// ============================
// ?? Metadata Operations
// ============================
const getMeta = (req, res) => {
  try {
    const folderPath = path.join(BASE_UPLOAD_PATH, req.query.folderPath || "");
    if (!fs.existsSync(folderPath))
      return res.status(404).json({ error: "Folder not found" });
    const meta = readMeta(folderPath, req.query.fileName);
    res.json({ meta });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

const updateMeta = (req, res) => {
  try {
    const folderPath = path.join(BASE_UPLOAD_PATH, req.body.folderPath || "");
    if (!fs.existsSync(folderPath))
      return res.status(404).json({ error: "Folder not found" });

    const meta = readMeta(folderPath, req.body.fileName);
    Object.assign(meta, req.body.data);
    meta.updatedAt = new Date().toISOString();
    writeMeta(folderPath, meta, req.body.fileName);

    res.json({ message: "Metadata updated", meta });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

// ============================
// ?? Recursive Folder Listing (Clean)
// ============================
//const listFoldersAndFiles = (req, res) => {
 //try {
  //  const folderPath = path.join(BASE_UPLOAD_PATH, req.query.folderPath || "");
  //  if (!fs.existsSync(folderPath)) {
   //   return res.status(404).json({ error: "Folder not found" });
  // }

    // Recursive function
  //  const readRecursive = (dir) => {
   //   const entries = fs.readdirSync(dir, { withFileTypes: true });

   //   let folders = 0;
   //   let files = 0;

   //   const contents = entries
     //   .filter(
     //     (entry) => !entry.name.endsWith(".meta.json") // hide meta files
     //   )
      //  .map((entry) => {
       //   const fullPath = path.join(dir, entry.name);
       //   const relativePath = path
        //    .relative(BASE_UPLOAD_PATH, fullPath)
         //   .replace(/\\/g, "/"); // clean path for Windows

        //  if (entry.isDirectory()) {
         //   folders++;
          //  return {
          //    name: entry.name,
           //   type: "folder",
           //   path: relativePath,
           //   meta: readMeta(fullPath),
           //   children: readRecursive(fullPath),
          //  };
       //   } else {
           // files++;
          //  return {
           //   name: entry.name,
           //   type: "file",
           //   path: relativePath,
           //   meta: readMeta(path.dirname(fullPath), entry.name),
         //   };
        //  }
      //  });

     // return contents;
   // };

  //  const structure = readRecursive(folderPath);

  //  res.json({
  //    folder: req.query.folderPath || "/",
  //    contents: structure,
  //  });
 // } catch (err) {
  //  console.error("Error reading folders:", err);
  //  res.status(500).json({ error: "Internal Server Error" });
 // }
//};
const listFoldersAndFiles = (req, res) => {
  try {
    const folderPath = path.join(BASE_UPLOAD_PATH, req.query.folderPath || "");
    if (!fs.existsSync(folderPath)) {
      return res.status(404).json({ error: "Folder not found" });
    }

    // Recursive function
    const readRecursive = (dir) => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });

      return entries
        .filter((entry) => !entry.name.endsWith(".meta.json")) // hide meta files
        .map((entry) => {
          const fullPath = path.join(dir, entry.name);
          const relativePath = path
            .relative(BASE_UPLOAD_PATH, fullPath)
            .replace(/\\/g, "/"); // clean path for Windows

          if (entry.isDirectory()) {
            const meta = readMeta(fullPath);

            // Skip trashed folders
            if (meta?.trashed === true) return null;

            return {
              name: entry.name,
              type: "folder",
              path: relativePath,
              meta,
              children: readRecursive(fullPath),
            };
          } else {
            const meta = readMeta(path.dirname(fullPath), entry.name);

            // Skip trashed files
            if (meta?.trashed === true) return null;

            return {
              name: entry.name,
              type: "file",
              path: relativePath,
              meta,
            };
          }
        })
        .filter(Boolean); // remove nulls
    };

    const structure = readRecursive(folderPath);

    res.json({
      folder: req.query.folderPath || "/",
      contents: structure,
    });
  } catch (err) {
    console.error("? Error reading folders:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

const readAllRecursive = (dir) => {
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  return entries
    .filter((e) => !e.name.endsWith(".meta.json"))
    .map((entry) => {
      const fullPath = path.join(dir, entry.name);
      const relativePath = path
        .relative(BASE_UPLOAD_PATH, fullPath)
        .replace(/\\/g, "/");

      if (entry.isDirectory()) {
        return {
          name: entry.name,
          type: "folder",
          path: relativePath,
          meta: readMeta(fullPath),
          children: readAllRecursive(fullPath),
        };
      } else {
        return {
          name: entry.name,
          type: "file",
          path: relativePath,
          meta: readMeta(path.dirname(fullPath), entry.name),
        };
      }
    });
};
//const restoreItem = async (req, res) => {
 // try {
   // const { targetPath } = req.body;

   // if (!targetPath) {
   //   return res
    //    .status(400)
     //   .json({ success: false, message: "targetPath required" });
  //  }

  //  const fullPath = path.join(BASE_UPLOAD_PATH, targetPath);

 //   if (!fs.existsSync(fullPath)) {
  //    return res
    //    .status(404)
    //    .json({ success: false, message: "Item not found" });
   // }

  //  const stat = fs.statSync(fullPath);

    // Helper to restore meta
   // const restoreMeta = (metaFilePath) => {
   //   if (!fs.existsSync(metaFilePath)) return;

    //  const meta = JSON.parse(fs.readFileSync(metaFilePath, "utf8"));

      // ?? Remove trash fields
    //  delete meta.trashed;
    //  delete meta.trash;

    //  fs.writeFileSync(metaFilePath, JSON.stringify(meta, null, 2));
   // };

    // ?? Folder restore
   // if (stat.isDirectory()) {
   //   const folderMetaPath = path.join(
     //   fullPath,
     //   "folder.meta.json" // your standard folder meta name
    //  );

    //  restoreMeta(folderMetaPath);

    //  return res.json({
    //    success: true,
   //     message: "Folder restored successfully",
   //   });
  //  }

    // ?? File restore
  //  else {
    //  const fileMetaPath = `${fullPath}.meta.json`;

    //  restoreMeta(fileMetaPath);

    //  return res.json({
    //    success: true,
    //    message: "File restored successfully",
    //  });
   // }
 // } catch (err) {
   // console.error("? restoreItem error:", err);
   // return res.status(500).json({
    //  success: false,
    //  message: "Failed to restore item",
   // });
 // }
//};
const restoreItem = async (req, res) => {
  try {
    const { targetPath } = req.body;

    if (!targetPath) {
      return res
        .status(400)
        .json({ success: false, message: "targetPath required" });
    }

    const fullPath = path.join(BASE_UPLOAD_PATH, targetPath);

    if (!fs.existsSync(fullPath)) {
      return res
        .status(404)
        .json({ success: false, message: "Item not found" });
    }

    // Helper to restore meta
    const restoreMeta = (metaFilePath) => {
      if (!fs.existsSync(metaFilePath)) return;

      const meta = JSON.parse(fs.readFileSync(metaFilePath, "utf8"));

      delete meta.trashed;
      delete meta.trash;

      fs.writeFileSync(metaFilePath, JSON.stringify(meta, null, 2));
    };

    // Recursive restore for folder
    const restoreFolderRecursively = (folderPath) => {
      const folderMetaPath = path.join(folderPath, "folder.meta.json");
      restoreMeta(folderMetaPath);

      const children = fs.readdirSync(folderPath, { withFileTypes: true });

      for (const child of children) {
        const childFullPath = path.join(folderPath, child.name);
        if (child.isDirectory()) {
          restoreFolderRecursively(childFullPath); // recursive call
        } else {
          const fileMetaPath = `${childFullPath}.meta.json`;
          restoreMeta(fileMetaPath);
        }
      }
    };

    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      restoreFolderRecursively(fullPath);
      return res.json({
        success: true,
        message: "Folder and all sub-items restored successfully",
      });
    } else {
      const fileMetaPath = `${fullPath}.meta.json`;
      restoreMeta(fileMetaPath);
      return res.json({
        success: true,
        message: "File restored successfully",
      });
    }
  } catch (err) {
    console.error("? restoreItem error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to restore item",
    });
  }
};
//const listTrashedItems = (req, res) => {
 // try {
 //   const folderPath = path.join(BASE_UPLOAD_PATH, req.query.folderPath || "");
 //   if (!fs.existsSync(folderPath)) {
 //     return res.status(404).json({ error: "Folder not found" });
 //   }

 //   const readTrashedRecursive = (dir) => {
 //     const entries = fs.readdirSync(dir, { withFileTypes: true });
 //     const result = [];

     // for (const entry of entries) {
     //   if (entry.name.endsWith(".meta.json")) continue;

     //   const fullPath = path.join(dir, entry.name);
      //  const relativePath = path
      //    .relative(BASE_UPLOAD_PATH, fullPath)
      //    .replace(/\\/g, "/");

      //  if (entry.isDirectory()) {
      //    const meta = readMeta(fullPath);

          // Include folder if trashed
      //    if (meta?.trashed) {
       //     result.push({
        //      name: entry.name,
        //      type: "folder",
        //      path: relativePath,
          //    meta,
          //   children: readAllRecursive(fullPath),
          //  });
         // } else {
            // Still need to check nested files/folders
         //   result.push(...readTrashedRecursive(fullPath));
       //   }
      //  } else {
        //  const meta = readMeta(path.dirname(fullPath), entry.name);

       //   if (meta?.trashed) {
         //   result.push({
            //  name: entry.name,
            //  type: "file",
            //  path: relativePath,
            //  meta,
           // });
       //   }
      //  }
    //  }

    //  return result;
  //  };

  //  const trashedStructure = readTrashedRecursive(folderPath);

  //  res.json({
   //   folder: req.query.folderPath || "/",
    //  contents: trashedStructure,
  //  });
  //} catch (err) {
  //  console.error("? Error reading trashed folders/files:", err);
   // res.status(500).json({ error: "Internal Server Error" });
 // }
//};
const listTrashedItems = (req, res) => {
  try {
    const folderPath = path.join(BASE_UPLOAD_PATH, req.query.folderPath || "");
    if (!fs.existsSync(folderPath)) {
      return res.status(404).json({ error: "Folder not found" });
    }

    const grouped = {
      Admin: [],
      Client: [],
      Unknown: [],
    };

    const readTrashedRecursive = (dir) => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });

      for (const entry of entries) {
        if (entry.name.endsWith(".meta.json")) continue;

        const fullPath = path.join(dir, entry.name);
        const relativePath = path
          .relative(BASE_UPLOAD_PATH, fullPath)
          .replace(/\\/g, "/");

        if (entry.isDirectory()) {
          const meta = readMeta(fullPath);

          if (meta?.trashed) {
            const trashedBy = meta?.trash?.trashedBy || "Unknown";

            grouped[trashedBy]?.push({
              name: entry.name,
              type: "folder",
              path: relativePath,
              meta,
              children: readAllRecursive(fullPath),
            });
          } else {
            readTrashedRecursive(fullPath);
          }
        } else {
          const meta = readMeta(path.dirname(fullPath), entry.name);

          if (meta?.trashed) {
            const trashedBy = meta?.trash?.trashedBy || "Unknown";

            grouped[trashedBy]?.push({
              name: entry.name,
              type: "file",
              path: relativePath,
              meta,
            });
          }
        }
      }
    };

    readTrashedRecursive(folderPath);

    res.json({
      folder: req.query.folderPath || "/",
      contents: grouped,
    });
  } catch (err) {
    console.error("? Error reading trashed folders/files:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

//const clientListFoldersAndFiles = (req, res) => {
 // try {
  //  const folderPath = path.join(BASE_UPLOAD_PATH, req.query.folderPath || "");
  //  if (!fs.existsSync(folderPath)) {
   //   return res.status(404).json({ error: "Folder not found" });
  //  }

    // ?? Recursive function to read folders and files
  //  const readRecursive = (dir) => {
    //  const entries = fs.readdirSync(dir, { withFileTypes: true });

   //   const contents = entries
    //    .filter(
     //     (entry) =>
     //       !entry.name.endsWith(".meta.json") && entry.name !== "Private" // ?? skip private folder
     //   )
      //  .map((entry) => {
       //   const fullPath = path.join(dir, entry.name);
        //  const relativePath = path
         //   .relative(BASE_UPLOAD_PATH, fullPath)
         //   .replace(/\\/g, "/");

        //  if (entry.isDirectory()) {
        //    return {
         //     name: entry.name,
         //     type: "folder",
          //    path: relativePath,
          //    meta: readMeta(fullPath),
              // ?? stop recursion if current folder is "private"
          //    children: entry.name === "Private" ? [] : readRecursive(fullPath),
         //   };
         // } else {
          //  return {
            //  name: entry.name,
            //  type: "file",
            //  path: relativePath,
            //  meta: readMeta(path.dirname(fullPath), entry.name),
          //  };
         // }
       // });

    //  return contents;
  //  };

  //  const structure = readRecursive(folderPath);

  //  res.json({
//message:"data retrive successfully",
// folder: req.query.folderPath || "/",
     // contents: structure,
  //  });
 // } catch (err) {
  //  console.error("Error reading folders:", err);
  //  res.status(500).json({ error: "Internal Server Error" });
 // }
//};

const clientListFoldersAndFiles = (req, res) => {
  try {
    const folderPath = path.join(BASE_UPLOAD_PATH, req.query.folderPath || "");
    if (!fs.existsSync(folderPath)) {
      return res.status(404).json({ error: "Folder not found" });
    }

    // Recursive function
    const readRecursive = (dir) => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });

      return entries
        .filter(
          (entry) => !entry.name.endsWith(".meta.json") && entry.name !== "Private" // skip meta and Private folder
        )
        .map((entry) => {
          const fullPath = path.join(dir, entry.name);
          const relativePath = path
            .relative(BASE_UPLOAD_PATH, fullPath)
            .replace(/\\/g, "/");

          if (entry.isDirectory()) {
            const meta = readMeta(fullPath);

            // Skip trashed folders
            if (meta?.trashed === true) return null;

            return {
              name: entry.name,
              type: "folder",
              path: relativePath,
              meta,
              // stop recursion only if folder is "Private", otherwise recurse
              children: entry.name === "Private" ? [] : readRecursive(fullPath),
            };
          } else {
            const meta = readMeta(path.dirname(fullPath), entry.name);

            // Skip trashed files
            if (meta?.trashed === true) return null;

            return {
              name: entry.name,
              type: "file",
              path: relativePath,
              meta,
            };
          }
        })
        .filter(Boolean); // remove nulls
    };

    const structure = readRecursive(folderPath);

    res.json({
      message: "Data retrieved successfully",
      folder: req.query.folderPath || "/",
      contents: structure,
    });
  } catch (err) {
    console.error("Error reading folders:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

const lockUnlockInvoice = async (req, res) => {
  try {
    const { filePath, invoiceIds, action } = req.body;
    // action = "lock" OR "unlock"
    console.log("request body",req.body)
    if (!filePath || !action)
      return res.status(400).json({ error: "filePath & action are required" });

    const fullPath = path.join(BASE_UPLOAD_PATH, filePath);
    if (!fs.existsSync(fullPath))
      return res.status(404).json({ error: "File not found" });

    const parentDir = path.dirname(fullPath);
    const fileName = path.basename(fullPath);

    let fileMeta = readMeta(parentDir, fileName);
    if (!fileMeta || Object.keys(fileMeta).length === 0)
      return res.status(400).json({ error: "Metadata not found" });

   /** =====================  UNLOCK INVOICE  ===================== **/
if (action === "unlock") {
  if (!invoiceIds || !Array.isArray(invoiceIds))
    return res.status(400).json({ error: "invoiceIds array required for unlock" });

  fileMeta.invoiceLock = [];
  fileMeta.lockInvoiceStatus = "";
  fileMeta.updatedAt = new Date().toISOString();

  writeMeta(parentDir, fileMeta, fileName);

  // Delete invoice lock records using invoiceIds
  await InvoiceLock.deleteMany({
    invoiceId: { $in: invoiceIds },
    documentPath: filePath
  });

  return res.json({ message: "Invoice unlocked successfully", fileMeta });
}


    /** =====================  LOCK INVOICE  ===================== **/
    if (action === "lock") {
      if (!invoiceIds || !Array.isArray(invoiceIds))
        return res.status(400).json({ error: "invoiceIds array required for lock" });

      fileMeta.invoiceLock = invoiceIds;
      fileMeta.lockInvoiceStatus = "pendingpayment";
      fileMeta.updatedAt = new Date().toISOString();

      writeMeta(parentDir, fileMeta, fileName);

      // Create DB invoice lock entries
      for (const invoiceId of invoiceIds) {
        const exist = await InvoiceLock.findOne({ invoiceId, documentPath: filePath });
        if (!exist) {
          await InvoiceLock.create({
            invoiceId,
            documentPath: filePath,
            status: "pendingpayment",
          });
        }
      }

      return res.json({ message: "Invoice locked successfully", fileMeta });
    }

    return res.status(400).json({ error: "Invalid action (use 'lock' or 'unlock')" });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};

const sendApprovalEmail = require('../utils/sendApprovalEmail');

const toggleApprovalStatus = async (req, res) => {
  try {
    const { 
      filePath, action, accountId, fileUrl, filename, clientEmail, 
      approvalId, declineReason ,description
    } = req.body;

    if (!filePath || !action)
      return res.status(400).json({ error: "filePath & action are required" });

    const fullPath = path.join(BASE_UPLOAD_PATH, filePath);
    if (!fs.existsSync(fullPath))
      return res.status(404).json({ error: "File not found" });

    const parentDir = path.dirname(fullPath);
    const fileName = path.basename(fullPath);
    let fileMeta = readMeta(parentDir, fileName);
    if (!fileMeta) return res.status(400).json({ error: "File metadata not found" });
 
    /* ========== SEND ========== */
    if (action === "send") {
      if (!accountId || !fileUrl || !filename || !clientEmail)
        return res.status(400).json({ error: "required fields missing" });
console.log(`?? Sending approval for ${filename} to ${clientEmail}`);
      const newApproval = await Approvals.create({
        accountId,
        filename,
        fileUrl,
        clientEmail,
        status: "pending",
description:description
      });
console.log("newapproval",newApproval)
      fileMeta.authStatus = "pendingApproval";
      fileMeta.approvalId = newApproval._id;
      fileMeta.updatedAt = new Date().toISOString();
      writeMeta(parentDir, fileMeta, fileName);

  
      // 4. IMMEDIATE SUCCESS RESPONSE
      return res.json({ 
       message: "Approval sent successfully & email queued", 
        fileMeta,
        approvalId: newApproval._id
      });
    }


    /* ========== CANCEL (Manual Cancel) ========== */
    if (action === "cancel") {
      if (!approvalId) return res.status(400).json({ error: "approvalId required" });

      await Approvals.findByIdAndUpdate(approvalId, { status: "cancelled" });

      fileMeta.authStatus = "";
      fileMeta.approvalId = null;
      fileMeta.cancelReason = null;
      fileMeta.updatedAt = new Date().toISOString();
      writeMeta(parentDir, fileMeta, fileName);

      return res.json({ message: "Approval cancelled", fileMeta });
    }

    /* ========== APPROVE ========== */
    if (action === "approve") {
      if (!approvalId) return res.status(400).json({ error: "approvalId required" });

      await Approvals.findByIdAndUpdate(approvalId, { status: "approved" });

      fileMeta.authStatus = "approvalCompleted";
      fileMeta.updatedAt = new Date().toISOString();
      writeMeta(parentDir, fileMeta, fileName);

      return res.json({ message: "Approved successfully", fileMeta });
    }

    /* ========== DECLINE (New Feature) ========== */
    if (action === "decline") {
      if (!approvalId) return res.status(400).json({ error: "approvalId required" });
      if (!declineReason)
        return res.status(400).json({ error: "declineReason required" });

      await Approvals.findByIdAndUpdate(approvalId, {
        status: "cancelled",
        description: declineReason, // save reason in DB
      });

      fileMeta.authStatus = "declinedApproval";
      fileMeta.cancelReason = declineReason; // store reason in metadata
      fileMeta.updatedAt = new Date().toISOString();
      writeMeta(parentDir, fileMeta, fileName);

      return res.json({ message: "Approval declined & reason saved", fileMeta });
    }

    return res.status(400).json({ error: "Invalid action" });

  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};


// BULK DELETE FILES/FOLDERS
// BULK DELETE FILES/FOLDERS
const bulkDeleteItems = async (req, res) => {
  try {
    const { paths } = req.body;
    
    if (!paths || !Array.isArray(paths) || paths.length === 0) {
      return res.status(400).json({ 
        success: false, 
        message: "paths array is required and must not be empty" 
      });
    }

    const results = [];
    const errors = [];

    for (const targetPath of paths) {
      try {
        // ? Normalize the path and ensure it's relative to BASE_UPLOAD_PATH
        const normalizedPath = path.normalize(targetPath);
        const fullPath = path.join(BASE_UPLOAD_PATH, normalizedPath);

        // ? Security check: prevent path traversal attacks
        if (!fullPath.startsWith(path.resolve(BASE_UPLOAD_PATH))) {
          errors.push({ 
            path: targetPath, 
            error: "Invalid path - security violation" 
          });
          continue;
        }

        if (!fs.existsSync(fullPath)) {
          errors.push({ 
            path: targetPath, 
            error: "File or folder not found" 
          });
          continue;
        }

        const stats = fs.statSync(fullPath);
        const isDirectory = stats.isDirectory();

        // ? Handle metadata file paths correctly
        let metaFilePath = "";
        let metaData = null;

        if (isDirectory) {
          // For directories, metadata file is at `${folderPath}.meta.json`
          metaFilePath = `${fullPath}.meta.json`;
        } else {
          // For files, metadata file is in same directory with .meta.json extension
          const dir = path.dirname(fullPath);
          const baseName = path.basename(fullPath);
          metaFilePath = path.join(dir, `${baseName}.meta.json`);
        }

        // Read metadata if exists
        if (fs.existsSync(metaFilePath)) {
          try {
            metaData = JSON.parse(fs.readFileSync(metaFilePath, "utf8"));
          } catch (metaErr) {
            console.warn(`Failed to parse metadata for ${targetPath}:`, metaErr);
          }
        }

        // Delete the file or folder
        if (isDirectory) {
          // Recursively delete directory
          fs.rmSync(fullPath, { 
            recursive: true, 
            force: true,
            maxRetries: 3,
            retryDelay: 100 
          });
          
          // Delete the directory metadata file
          if (fs.existsSync(metaFilePath)) {
            fs.unlinkSync(metaFilePath);
          }
        } else {
          // Delete single file
          fs.unlinkSync(fullPath);
          
          // Delete file metadata
          if (fs.existsSync(metaFilePath)) {
            fs.unlinkSync(metaFilePath);
          }
        }

        // ? Call helper functions to clean up
        try {
          removeFromParentMetadata(fullPath);
        } catch (parentMetaErr) {
          console.warn(`Failed to remove from parent metadata for ${targetPath}:`, parentMetaErr);
        }

        // ? Delete related DB records if metadata exists
        if (metaData) {
          try {
            await deleteLinkedDBRecords(metaData);
          } catch (dbErr) {
            console.warn(`Failed to delete DB records for ${targetPath}:`, dbErr);
          }
        }

        // ? Add successful result
        results.push({
          path: targetPath,
          success: true,
          type: isDirectory ? "folder" : "file",
          message: `${isDirectory ? "Folder" : "File"} deleted successfully`
        });

      } catch (err) {
        console.error(`Error deleting ${targetPath}:`, err);
        
        // ? More detailed error information
        errors.push({
          path: targetPath,
          error: err.message,
          code: err.code || "UNKNOWN_ERROR"
        });
      }
    }

    // ? More detailed response
    return res.json({
      success: errors.length === 0,
      message: errors.length > 0 
        ? `Processed ${paths.length} items with ${errors.length} errors` 
        : `All ${paths.length} items processed successfully`,
      results,
      errors,
      summary: {
        total: paths.length,
        success: results.length,
        failed: errors.length,
        successRate: paths.length > 0 ? ((results.length / paths.length) * 100).toFixed(2) + '%' : '0%'
      }
    });

  } catch (err) {
    console.error("? Error in bulkDeleteItems:", err);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: err.message,
      stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });
  }
};
// BULK LOCK/UNLOCK FILES AND FOLDERS
const bulkSetReadOnly = async (req, res) => {
  try {
    const { paths, readOnly } = req.body;
    
    if (!paths || !Array.isArray(paths) || paths.length === 0) {
      return res.status(400).json({ 
        error: "paths array is required and must not be empty" 
      });
    }

    if (typeof readOnly !== 'boolean') {
      return res.status(400).json({ 
        error: "readOnly boolean is required" 
      });
    }

    const results = [];
    const errors = [];

    for (const targetPath of paths) {
      try {
        const fullPath = path.join(BASE_UPLOAD_PATH, targetPath);
        
        if (!fs.existsSync(fullPath)) {
          errors.push({ path: targetPath, error: "Not found" });
          continue;
        }

        const isDirectory = fs.lstatSync(fullPath).isDirectory();
        
        if (isDirectory) {
          // Handle folder
          const meta = readMeta(fullPath);
          meta.readOnly = readOnly;
          meta.updatedAt = new Date().toISOString();
          writeMeta(fullPath, meta);
          
          results.push({
            path: targetPath,
            type: "folder",
            success: true,
            readOnly,
            message: `Folder ${readOnly ? "locked" : "unlocked"}`
          });
        } else {
          // Handle file
          const folderPath = path.dirname(fullPath);
          const fileName = path.basename(fullPath);
          
          const meta = readMeta(folderPath, fileName);
          meta.readOnly = readOnly;
          meta.updatedAt = new Date().toISOString();
          writeMeta(folderPath, meta, fileName);
          
          results.push({
            path: targetPath,
            type: "file",
            success: true,
            readOnly,
            message: `File ${readOnly ? "locked" : "unlocked"}`
          });
        }
      } catch (err) {
        errors.push({
          path: targetPath,
          error: err.message
        });
        console.error(`Error processing ${targetPath}:`, err);
      }
    }

    return res.json({
      success: errors.length === 0,
      message: `${readOnly ? "Locked" : "Unlocked"} ${results.length} item(s)`,
      results,
      errors,
      summary: {
        total: paths.length,
        success: results.length,
        failed: errors.length,
        operation: readOnly ? "lock" : "unlock"
      }
    });

  } catch (err) {
    console.error("? Error in bulkSetReadOnly:", err);
    return res.status(500).json({ 
      error: "Internal Server Error",
      details: err.message 
    });
  }
};
const getUniquePath = (baseDir, name) => {
  const ext = path.extname(name);
  const baseName = path.basename(name, ext);

  let counter = 1;
  let candidate = path.join(baseDir, name);

  while (fs.existsSync(candidate)) {
    const newName = `${baseName} (${counter})${ext}`;
    candidate = path.join(baseDir, newName);
    counter++;
  }

  return candidate;
};


// BULK MOVE FILES/FOLDERS
const bulkMoveItems = async (req, res) => {
  try {
    const { paths, targetPath: destinationPath } = req.body;
    
    if (!paths || !Array.isArray(paths) || paths.length === 0) {
      return res.status(400).json({ 
        error: "paths array is required and must not be empty" 
      });
    }

    if (!destinationPath) {
      return res.status(400).json({ 
        error: "targetPath (destination) is required" 
      });
    }

    const destFull = path.join(BASE_UPLOAD_PATH, destinationPath);
    
    if (!fs.existsSync(destFull)) {
      return res.status(404).json({ error: "Destination folder not found" });
    }

    if (!fs.lstatSync(destFull).isDirectory()) {
      return res.status(400).json({ error: "Destination must be a folder" });
    }

    const results = [];
    const errors = [];

    for (const sourcePath of paths) {
      try {
        const srcFull = path.join(BASE_UPLOAD_PATH, sourcePath);
        
       // const itemName = path.basename(srcFull);
       // const targetFullPath = path.join(destFull, itemName);

        // Check if item already exists at destination
      //  if (fs.existsSync(targetFullPath)) {
       //   errors.push({ 
       //     path: sourcePath, 
       //     error: "Item already exists at destination" 
       //   });
       //   continue;
      //  }
const itemName = path.basename(srcFull);

// ?? Auto-generate unique destination path
const targetFullPath = fs.existsSync(path.join(destFull, itemName))
  ? getUniquePath(destFull, itemName)
  : path.join(destFull, itemName);

// Final resolved name (important for meta)
const finalName = path.basename(targetFullPath);

        const isDirectory = fs.lstatSync(srcFull).isDirectory();

        // Try moving or copying+removing if across drives
        try {
          fs.renameSync(srcFull, targetFullPath);
        } catch (err) {
          if (err.code === "EXDEV" || err.code === "EPERM") {
            await fse.copy(srcFull, targetFullPath);
            await fse.remove(srcFull);
          } else {
            throw err;
          }
        }

        // Helper function to update metadata recursively
        const updateMetaRecursive = (dir) => {
          const folderMeta = readMeta(dir);
          folderMeta.updatedAt = new Date().toISOString();
          folderMeta.path = path
            .relative(BASE_UPLOAD_PATH, dir)
            .replace(/\\/g, "/");
          folderMeta.name = path.basename(dir);
          writeMeta(dir, folderMeta);

          const entries = fs.readdirSync(dir);
          for (const entry of entries) {
            const fullPath = path.join(dir, entry);
            if (fs.lstatSync(fullPath).isDirectory()) {
              updateMetaRecursive(fullPath);
            } else {
              const fileMeta = readMeta(dir, entry);
              if (Object.keys(fileMeta).length) {
                fileMeta.path = path
                  .relative(BASE_UPLOAD_PATH, fullPath)
                  .replace(/\\/g, "/");
                fileMeta.updatedAt = new Date().toISOString();
                writeMeta(dir, fileMeta, entry);
              }
            }
          }
        };

        // Update metadata for moved item
        if (isDirectory) {
          updateMetaRecursive(targetFullPath);
        } else {
          // Move meta file for single file
          const srcParent = path.dirname(srcFull);
          const destParent = path.dirname(targetFullPath);
          const fileName = path.basename(srcFull);
          const oldMetaPath = path.join(srcParent, `${fileName}.meta.json`);
          const newMetaPath = path.join(destParent, `${fileName}.meta.json`);

          if (fs.existsSync(oldMetaPath)) {
            try {
              fs.renameSync(oldMetaPath, newMetaPath);
            } catch (err) {
              if (err.code === "EXDEV" || err.code === "EPERM") {
                await fse.copy(oldMetaPath, newMetaPath);
                await fse.remove(oldMetaPath);
              } else {
                throw err;
              }
            }

            // Update meta content
            const fileMeta = JSON.parse(fs.readFileSync(newMetaPath, "utf8"));
            fileMeta.path = path
              .relative(BASE_UPLOAD_PATH, targetFullPath)
              .replace(/\\/g, "/");
            fileMeta.updatedAt = new Date().toISOString();
            writeMeta(destParent, fileMeta, fileName);
          } else {
            // Create new meta if doesn't exist
            const stats = fs.statSync(targetFullPath);
            const newFileMeta = {
              name: fileName,
              path: path.relative(BASE_UPLOAD_PATH, targetFullPath).replace(/\\/g, "/"),
              size: stats.size,
              createdAt: stats.birthtime,
              updatedAt: new Date().toISOString(),
              readOnly: false,
              readStatus: false,
              signStatus: "",
              authStatus: "",

            };
            writeMeta(destParent, newFileMeta, fileName);
          }
        }

        results.push({
          path: sourcePath,
          newPath: path.relative(BASE_UPLOAD_PATH, targetFullPath).replace(/\\/g, "/"),
          type: isDirectory ? "folder" : "file",
          success: true,
          message: `${isDirectory ? "Folder" : "File"} moved successfully`
        });

      } catch (err) {
        errors.push({
          path: sourcePath,
          error: err.message
        });
        console.error(`Error moving ${sourcePath}:`, err);
      }
    }

    return res.json({
      success: errors.length === 0,
      message: `Moved ${results.length} item(s) to ${destinationPath}`,
      results,
      errors,
      summary: {
        total: paths.length,
        success: results.length,
        failed: errors.length,
        destination: destinationPath
      }
    });

  } catch (err) {
    console.error("? Error in bulkMoveItems:", err);
    return res.status(500).json({
      error: "Failed to move items",
      details: err.message
    });
  }
};
//const removeNewTagFromFile = (req, res) => {
  //try {
  //  const { filePath } = req.body;

  //  console.log("?? Incoming filePath:", filePath);

  //  const fullPath = path.resolve(BASE_UPLOAD_PATH, filePath);
  //  console.log("?? Resolved fullPath:", fullPath);

  //  if (!fs.existsSync(fullPath)) {
   //   console.error("? File not found at:", fullPath);
  //    return res.status(404).json({ error: "File not found" });
  //  }

  //  if (!fs.lstatSync(fullPath).isFile()) {
   //   return res.status(400).json({ error: "Not a file" });
  //  }

 //   const folderPath = path.dirname(fullPath);
 //   const fileName = path.basename(fullPath);

  //  let meta = readMeta(folderPath, fileName) || {};
  //  meta.tags = meta.tags || [];

  //  const before = meta.tags.length;
  //  meta.tags = meta.tags.filter(
  //    (t) => !(t.isSystemTag && t.tagName === "New")
  //  );

   // if (meta.tags.length === before) {
    //  return res.json({ message: "No New tag found", meta });
   // }

  //  meta.readStatus = true;
  //  meta.updatedAt = new Date().toISOString();

  //  writeMeta(folderPath, meta, fileName);

  //  res.json({ message: "New tag removed", meta });
 // } catch (err) {
  //  console.error("?? removeNewTagFromFile error:", err);
  //  res.status(500).json({ error: "Internal Server Error" });
 // }
//};

const removeNewTagFromFile = (req, res) => {
  try {
    const { filePath } = req.body;

    console.log("?? Incoming filePath:", filePath);

    const fullPath = path.resolve(BASE_UPLOAD_PATH, filePath);
    console.log("?? Resolved fullPath:", fullPath);

    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ error: "File not found" });
    }

    if (!fs.lstatSync(fullPath).isFile()) {
      return res.status(400).json({ error: "Not a file" });
    }

    const folderPath = path.dirname(fullPath);
    const fileName = path.basename(fullPath);

    let meta = readMeta(folderPath, fileName) || {};

    let updated = false;

    /* ?? Remove from tags */
    if (Array.isArray(meta.tags)) {
      const before = meta.tags.length;

      meta.tags = meta.tags.filter(
        (t) => !(t.isSystemTag && t.tagName === "New")
      );

      if (meta.tags.length !== before) {
        updated = true;
      }
    }

    /* ?? Remove from newTags */
    if (Array.isArray(meta.newTags)) {
      const before = meta.newTags.length;

      meta.newTags = meta.newTags.filter(
        (t) => !(t.isSystemTag && t.tagName === "New")
      );

      if (meta.newTags.length !== before) {
        updated = true;
      }

      // ?? Remove empty newTags field
      if (meta.newTags.length === 0) {
        delete meta.newTags;
      }
    }

    if (!updated) {
      return res.json({ message: "No New tag found", meta });
    }

    meta.readStatus = true;
    meta.updatedAt = new Date().toISOString();

    writeMeta(folderPath, meta, fileName);

    res.json({ message: "New tag removed", meta });
  } catch (err) {
    console.error("? removeNewTagFromFile error:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};


// Recursively delete trashed items
const deleteTrashedItem = (fullPath, isDirectory) => {
  if (isDirectory) {
    const metaPath = getMetaFilePath(fullPath, true);
    if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);

    const children = fs.readdirSync(fullPath);
    children.forEach((child) => {
      const childFullPath = path.join(fullPath, child);
      if (fs.statSync(childFullPath).isDirectory()) {
        deleteTrashedItem(childFullPath, true);
      } else {
        const childMetaPath = getMetaFilePath(childFullPath, false);
        if (fs.existsSync(childMetaPath)) fs.unlinkSync(childMetaPath);
        if (fs.existsSync(childFullPath)) fs.unlinkSync(childFullPath);
      }
    });

    if (fs.existsSync(fullPath)) fs.rmdirSync(fullPath);
  } else {
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
    const metaPath = getMetaFilePath(fullPath, false);
    if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
  }
};

// Cron job: runs every minute (for testing)
cron.schedule("* * * * *", () => {
  console.log("?? Running trash auto-delete job...");

  const checkFolder = (dir) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    entries.forEach((entry) => {
      if (entry.name.endsWith(".meta.json")) return;

      const fullPath = path.join(dir, entry.name);
      const metaPath = entry.isDirectory()
        ? getMetaFilePath(fullPath, true)
        : getMetaFilePath(fullPath, false);

      if (!fs.existsSync(metaPath)) return;

      const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
      if (meta?.trashed && meta.trash?.trashedAt) {
        const trashedAt = new Date(meta.trash.trashedAt);
        const now = new Date();
        // TESTING: set auto-delete after 1 minute
      //  if (now.getTime() - trashedAt.getTime() > 1 * 60 * 1000) {
  // TESTING: set auto-delete after 60 days
 // if (now.getTime() - trashedAt.getTime() > 60 * 24 * 60 * 60 * 1000) {
// TESTING: set auto-delete after 2 hrs

if (now.getTime() - trashedAt.getTime() > 2 * 60 * 60 * 1000) {
          console.log(`Deleting trashed item: ${fullPath}`);
          deleteTrashedItem(fullPath, entry.isDirectory());
        }
      }

     // if (entry.isDirectory()) checkFolder(fullPath);
    });
  };

  //checkFolder(BASE_UPLOAD_PATH);
});




const listPendingApprovalDocuments = (req, res) => {
  try {
    const rootPath = path.join(BASE_UPLOAD_PATH, req.query.folderPath || "");

    if (!fs.existsSync(rootPath)) {
      return res.status(404).json({ error: "Folder not found" });
    }

    const pendingFiles = [];

    const readPendingRecursive = (dir) => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });

      entries.forEach((entry) => {
        if (entry.name.endsWith(".meta.json")) return;

        const fullPath = path.join(dir, entry.name);
        const relativePath = path
          .relative(BASE_UPLOAD_PATH, fullPath)
          .replace(/\\/g, "/");

        if (entry.isDirectory()) {
          // continue recursion
          readPendingRecursive(fullPath);
        } else {
          const meta = readMeta(path.dirname(fullPath), entry.name);

          if (
            meta?.authStatus === "pendingApproval" &&
            meta?.approvalId
          ) {
            pendingFiles.push({
              name: entry.name,
              type: "file",
              path: relativePath,
              meta,
            });
          }
        }
      });
    };

    readPendingRecursive(rootPath);

    res.json({
      total: pendingFiles.length,
      documents: pendingFiles,
    });
  } catch (err) {
    console.error("? Pending approval read error:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

const listPendingSignatureDocuments = (req, res) => {
  try {
    const rootPath = path.join(BASE_UPLOAD_PATH, req.query.folderPath || "");

    if (!fs.existsSync(rootPath)) {
      return res.status(404).json({ error: "Folder not found" });
    }

    const pendingFiles = [];

    const readPendingRecursive = (dir) => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });

      entries.forEach((entry) => {
        if (entry.name.endsWith(".meta.json")) return;

        const fullPath = path.join(dir, entry.name);
        const relativePath = path
          .relative(BASE_UPLOAD_PATH, fullPath)
          .replace(/\\/g, "/");

        if (entry.isDirectory()) {
          readPendingRecursive(fullPath);
        } else {
          const meta = readMeta(path.dirname(fullPath), entry.name);

          if (
            meta?.signStatus === "pendingSignature" &&
            meta?.esignRequestId
          ) {
            pendingFiles.push({
              name: entry.name,
              type: "file",
              path: relativePath,
              meta,
            });
          }
        }
      });
    };

    readPendingRecursive(rootPath);

    res.json({
      total: pendingFiles.length,
      documents: pendingFiles,
    });
  } catch (err) {
    console.error("? Pending signature read error:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};


// ============================
// ?? Exports
// ============================
module.exports = {
  BASE_UPLOAD_PATH,
  ensureDir,
  getMetaPath,
  readMeta,
  writeMeta,
  handleFileUpload,
  uploadFile: [
    handleFileUpload,
    (req, res) =>
      res.status(201).json({
        message: "File uploaded successfully",
        file: req.file,
        folderMeta: req.folderMeta,
        fileMeta: req.fileMeta,
      }),
  ],
  handleFolderUpload,
  createFolder,
  setReadOnly,
  getMeta,
  updateMeta,
  listFolderContent, // ?? new function added here
  listFoldersAndFiles, // ?? add this line
listTrashedItems ,
  deleteItem,trashItems,restoreItem ,bulkTrashItems ,
  setFileReadOnly,
  moveItem,
  renameItem,downloadItems ,
  updateStatus,clientListFoldersAndFiles,  loadMetadata,
  saveMetadata,lockUnlockInvoice ,toggleApprovalStatus,uploadFolderZipFplder,uploadFolder,bulkDeleteItems,bulkSetReadOnly ,bulkMoveItems ,mergeUnzippedFolderToTarget,removeNewTagFromFile,listPendingApprovalDocuments,listPendingSignatureDocuments   
};
