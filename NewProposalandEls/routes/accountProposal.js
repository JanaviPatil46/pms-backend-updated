import express from 'express';
import StepperForm from '../models/AccountStepperForm.js';
import ProposalTemplate from "../models/StepperForm.js"
import "../models/AccountModel.js";
import Accounts from "../models/AccountModel.js";
import Contacts from "../models/ContactModel.js";
import mongoose from "mongoose";
import "../models/userModel.js"; // ensure User model is registered
import nodemailer from "nodemailer";
import transporter  from "../middleware/nodemailer.js";
import PDFDocument from "pdfkit";
import puppeteer from "puppeteer";
const router = express.Router();

// Reusable mail transporter (Gmail Example)
const mailTransporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 587,
  secure: false,
  auth: {
    user: process.env.EMAIL,
    pass: process.env.EMAIL_PASSWORD,
  },
  tls: { rejectUnauthorized: false },
});
router.post("/", async (req, res) => {
  try {
    /* ------------------ SAVE PROPOSAL ------------------ */
    const proposalData = {
      general: req.body.general || {},
      introduction: req.body.introduction || {},
      terms: req.body.terms || {},
      services: req.body.services || {
        option: "",
        invoices: [],
        itemizedData: {},
      },
      payments: req.body.payments || {},
      status: req.body.status || "Pending",
    };

    const proposal = new StepperForm(proposalData);
    await proposal.save();

    const accountIds = proposal.general?.account || [];
    const missingAccounts = [];

    /* ------------------ DATE HELPERS ------------------ */
    const getISOWeek = (date) => {
      const tmp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
      const dayNum = tmp.getUTCDay() || 7;
      tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
      const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
      return Math.ceil((((tmp - yearStart) / 86400000) + 1) / 7);
    };

    const getQuarter = (date) =>
      Math.floor((date.getMonth() + 3) / 3);

    const currentDate = new Date();

    const lastDay = new Date(currentDate);
    lastDay.setDate(lastDay.getDate() - 1);

    const nextDay = new Date(currentDate);
    nextDay.setDate(nextDay.getDate() + 1);

    const lastMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
    const nextMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1);

    const lastYearDate = new Date(currentDate.getFullYear() - 1, currentDate.getMonth(), 1);
    const nextYearDate = new Date(currentDate.getFullYear() + 1, currentDate.getMonth(), 1);

    const dateTokens = {
      CURRENT_DAY_FULL_DATE: currentDate.toLocaleDateString("en-US"),
      CURRENT_DAY_NUMBER: currentDate.getDate(),
      CURRENT_DAY_NAME: currentDate.toLocaleDateString("en-US", { weekday: "long" }),
      CURRENT_WEEK: getISOWeek(currentDate),
      CURRENT_MONTH_NUMBER: currentDate.getMonth() + 1,
      CURRENT_MONTH_NAME: currentDate.toLocaleDateString("en-US", { month: "long" }),
      CURRENT_QUARTER: getQuarter(currentDate),
      CURRENT_YEAR: currentDate.getFullYear(),

      LAST_DAY_FULL_DATE: lastDay.toLocaleDateString("en-US"),
      LAST_DAY_NUMBER: lastDay.getDate(),
      LAST_DAY_NAME: lastDay.toLocaleDateString("en-US", { weekday: "long" }),
      LAST_WEEK: getISOWeek(lastDay),
      LAST_MONTH_NUMBER: lastMonth.getMonth() + 1,
      LAST_MONTH_NAME: lastMonth.toLocaleDateString("en-US", { month: "long" }),
      LAST_QUARTER: getQuarter(lastMonth),
      LAST_YEAR: lastYearDate.getFullYear(),

      NEXT_DAY_FULL_DATE: nextDay.toLocaleDateString("en-US"),
      NEXT_DAY_NUMBER: nextDay.getDate(),
      NEXT_DAY_NAME: nextDay.toLocaleDateString("en-US", { weekday: "long" }),
      NEXT_WEEK: getISOWeek(nextDay),
      NEXT_MONTH_NUMBER: nextMonth.getMonth() + 1,
      NEXT_MONTH_NAME: nextMonth.toLocaleDateString("en-US", { month: "long" }),
      NEXT_QUARTER: getQuarter(nextMonth),
      NEXT_YEAR: nextYearDate.getFullYear(),
    };

    const replacePlaceholders = (template, data) =>
      template.replace(/\[([\w\s]+)\]/g, (_, key) => data[key.trim()] || "");

    /* ------------------ EMAIL PROCESS ------------------ */
    for (const accountId of accountIds) {
      const account = await Accounts.findById(accountId).lean();
      if (!account) continue;

      const contacts = Array.isArray(account.contacts) ? account.contacts : [];
      let hasAnyEmail = false;

      for (const accContact of contacts) {
        const contact = await Contacts.findById(accContact.contact).lean();
        if (contact?.email) {
          hasAnyEmail = true;
        }
      }

      // ?? ADMIN MAIL CONDITION (ONLY THIS)
      if (contacts.length > 0 && !hasAnyEmail) {
        missingAccounts.push(account.accountName);
        continue;
      }

      // ?? SEND PROPOSAL MAILS
      for (const accContact of contacts) {
        if (!accContact.canNotify) continue;

        const contact = await Contacts.findById(accContact.contact).lean();
        if (!contact?.email) continue;

        const proposalName = replacePlaceholders(
          proposal.general?.proposalName || "Proposal Document",
          {
            ACCOUNT_NAME: account.accountName,
            ...dateTokens,
          }
        );

        await transporter.sendMail({
          from: process.env.EMAIL,
          to: "nag.venkata@snpsofttech.com", // testing
          subject: `Review & Sign Document: ${proposalName}`,
          html: `
            <p><b>${proposalName}</b></p>
            <p>You have a new proposal to review and sign.</p>
            <a href="https://snptaxes.com/client/client/login"
              style="padding:10px 20px;background:#007bff;color:white;
              text-decoration:none;border-radius:6px;font-weight:bold;">
              Review & Sign
            </a>
          `,
        });
      }
    }

    /* ------------------ ADMIN ALERT ------------------ */
    if (missingAccounts.length > 0) {
      await transporter.sendMail({
        from: process.env.EMAIL,
        to: process.env.EMAIL,
        subject: "?? Proposal not delivered - Contact email missing",
        html: `
          <p>The following accounts have no contacts email:</p>
          <p><b>${missingAccounts.join(", ")}</b></p>
          <p>Proposal: ${proposal.general?.proposalName}</p>
        `,
      });
    }

    res.status(201).json({
      message: "Proposal created successfully",
      proposal,
    });
  } catch (error) {
    console.error("? Proposal error:", error);
    res.status(400).json({ error: error.message });
  }
});

// Create new proposal
router.post("/old", async (req, res) => {
  try {
    const proposalData = {
      general: req.body.general || {},
      introduction: req.body.introduction || {},
      terms: req.body.terms || {},
      services: req.body.services || { option: "", invoices: [], itemizedData: {} },
      payments: req.body.payments || {},
      status: req.body.status || "Pending",
    };

    const proposal = new StepperForm(proposalData);
    await proposal.save();

    const accountIds = proposal.general?.account || [];

    // ---------- UTILITIES ----------
function getISOWeek(date) {
  const tmp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  return Math.ceil((((tmp - yearStart) / 86400000) + 1) / 7);
}

function getQuarter(date) {
  return Math.floor((date.getMonth() + 3) / 3);
}

// ---------- BASE DATES ----------
const currentDate = new Date(); // <-- or new Date("01/07/2026") to test MM/DD/YYYY

// days
const lastDay = new Date(currentDate);
lastDay.setDate(lastDay.getDate() - 1);

const nextDay = new Date(currentDate);
nextDay.setDate(nextDay.getDate() + 1);

// months
const lastMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
const nextMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1);

// years
const lastYearDate = new Date(currentDate.getFullYear() - 1, currentDate.getMonth(), 1);
const nextYearDate = new Date(currentDate.getFullYear() + 1, currentDate.getMonth(), 1);

// ---------- CURRENT ----------
const currentFullDate = currentDate.toLocaleDateString("en-US");
const currentDayNumber = currentDate.getDate();
const currentDayName = currentDate.toLocaleDateString("en-US", { weekday: "long" });
const currentWeek = getISOWeek(currentDate);
const currentMonthNumber = currentDate.getMonth() + 1;
const currentMonthName = currentDate.toLocaleDateString("en-US", { month: "long" });
const currentQuarter = getQuarter(currentDate);
const currentYear = currentDate.getFullYear();

// ---------- LAST DAY ----------
const lastDayFullDate = lastDay.toLocaleDateString("en-US");
const lastDayNumber = lastDay.getDate();
const lastDayName = lastDay.toLocaleDateString("en-US", { weekday: "long" });
const lastWeek = getISOWeek(lastDay);
const lastQuarter = getQuarter(lastDay);
const lastDayYear = lastDay.getFullYear();

// ---------- NEXT DAY ----------
const nextDayFullDate = nextDay.toLocaleDateString("en-US");
const nextDayNumber = nextDay.getDate();
const nextDayName = nextDay.toLocaleDateString("en-US", { weekday: "long" });
const nextWeek = getISOWeek(nextDay);
const nextQuarter = getQuarter(nextDay);
const nextDayYear = nextDay.getFullYear();

// ---------- LAST MONTH ----------
const lastMonthNumber = lastMonth.getMonth() + 1;
const lastMonthName = lastMonth.toLocaleDateString("en-US", { month: "long" });
const lastMonthYear = lastMonth.getFullYear();
const lastMonthQuarter = getQuarter(lastMonth);

// ---------- NEXT MONTH ----------
const nextMonthNumber = nextMonth.getMonth() + 1;
const nextMonthName = nextMonth.toLocaleDateString("en-US", { month: "long" });
const nextMonthYear = nextMonth.getFullYear();
const nextMonthQuarter = getQuarter(nextMonth);

// ---------- LAST & NEXT YEAR ----------
const lastYear = lastYearDate.getFullYear();
const nextYear = nextYearDate.getFullYear();

// ---------- EXAMPLE CHECK ----------
console.log({
  currentFullDate,
  currentMonthName,
  currentYear,
  lastMonthName,
  lastMonthYear,
  nextMonthName,
  nextMonthYear,
  lastYear,
  nextYear
});
    // Replace placeholders function (exactly as in your first code)
    const replacePlaceholders = (template, data) => {
      return template.replace(/\[([\w\s]+)\]/g, (match, placeholder) => {
        return data[placeholder.trim()] || "";
      });
    };

    //?? FIX ADDED HERE
    const missingAccounts = [];

    if (Array.isArray(accountIds) && accountIds.length > 0) {
      for (const accountId of accountIds) {
        const account = await Accounts.findById(accountId).lean();
        if (!account) continue;

        let delivered = false;


        for (const accContact of account.contacts) {
         // if (!accContact.canLogin) continue;
  if (!accContact.canNotify) continue;
          const contact = await Contacts.findById(accContact.contact).lean();
          if (!contact || !contact.email) continue;
          const proposalLink = `https://snptaxes.com/client/client/login`;
          
          // Use replacePlaceholders for proposal name
          const proposalName = replacePlaceholders(proposal.general?.proposalName || "Proposal Document", {
            ACCOUNT_NAME: account.accountName,
            CURRENT_DAY_FULL_DATE: currentFullDate,
      CURRENT_DAY_NUMBER: currentDayNumber,
      CURRENT_DAY_NAME: currentDayName,
      CURRENT_WEEK: currentWeek,
      CURRENT_MONTH_NUMBER: currentMonthNumber,
      CURRENT_MONTH_NAME: currentMonthName,
      CURRENT_QUARTER: currentQuarter,
      CURRENT_YEAR: currentYear,

      LAST_DAY_FULL_DATE: lastDayFullDate,
      LAST_DAY_NUMBER: lastDayNumber,
      LAST_DAY_NAME: lastDayName,
      LAST_WEEK: lastWeek,
      LAST_MONTH_NUMBER: lastMonthNumber,
      LAST_MONTH_NAME: lastMonthName,
      LAST_QUARTER: lastQuarter,
      LAST_YEAR: lastYear,

      NEXT_DAY_FULL_DATE: nextDayFullDate,
      NEXT_DAY_NUMBER: nextDayNumber,
      NEXT_DAY_NAME: nextDayName,
      NEXT_WEEK: nextWeek,
      NEXT_MONTH_NUMBER: nextMonthNumber,
      NEXT_MONTH_NAME: nextMonthName,
      NEXT_QUARTER: nextQuarter,
      NEXT_YEAR: nextYear
          });

          await transporter.sendMail({
            from: process.env.EMAIL,
          //  to: contact.email,
to:"nag.venkata@snpsofttech.com",
            subject: `Review & Sign Document: ${proposalName}`,
            html: `
              <p><b>${proposalName}</b></p>
             <p>You have a new proposal to review and sign.</p>

              <a href="${proposalLink}" 
               style="padding:10px 20px;background:#007bff;color:white;text-decoration:none;border-radius:6px;font-weight:bold;">
                Review & Sign
              </a>

                       `,
          });

          console.log(`?? Proposal email sent to ${contact.email}`);
          delivered = true;
       }

        // ?? If no contact got the email ? mark account
        if (!delivered) missingAccounts.push(account.accountName);
      }

      // ?? Notify admin if any accounts had no valid contact emails
      if (missingAccounts.length > 0) {
        await transporter.sendMail({
          from: process.env.EMAIL,
          to: process.env.EMAIL,
          subject: "? Proposal not delivered - No valid contacts",
          html: `
            <p>The following accounts have no contacts with login + email:</p>
            <p><b>${missingAccounts.join(", ")}</b></p>
            <p>Proposal: ${proposal.general?.proposalName}</p>
          `,
        });

        console.log("? Admin notified about missing contact emails");
      }
    }

    res.status(201).json({
      message: "Proposal created successfully and emails processed.",
      proposal,
   });

  } catch (error) {
   console.error("? Error creating proposal:", error);
    res.status(400).json({ error: error.message });
  }
});
// Get all proposals
router.get('/', async (req, res) => {
  try {
    const proposals = await StepperForm.find().sort({ createdAt: -1 });
res.json({ proposallist: proposals });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
// Get proposals by status = "Pending"
router.get('/status/pending', async (req, res) => {
  try {
    const proposals = await StepperForm.find({ status: "Pending" }).sort({ createdAt: -1 });
    res.json({ proposallist: proposals });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
// Get proposals by account ID and status = "Pending"
//router.get('/byaccount/:accountId/status/pending', async (req, res) => {
  //try {
   // const { accountId } = req.params;

   // const proposals = await StepperForm.find({
     // "general.account": accountId,  // account reference inside general object
     // status: "Pending"
   // })
    //  .populate("general.account", "accountName _id") // optional: populate account details
    //  .sort({ createdAt: -1 });

   // res.json({ proposallist: proposals });
 // } catch (error) {
  //  res.status(500).json({ error: error.message });
 // }
//});
// Get proposals by account ID and status = "Pending"
router.get('/byaccount/:accountId/status/pending', async (req, res) => {
  try {
    const { accountId } = req.params;

    let proposals = await StepperForm.find({
      "general.account": accountId,
      status: "Pending",
    })
      .populate("general.account", "accountName _id")
      .sort({ createdAt: -1 });

    // -----------------------
    // DATE VALUES
    // -----------------------
   // ---------- UTILITIES ----------
function getISOWeek(date) {
  const tmp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  return Math.ceil((((tmp - yearStart) / 86400000) + 1) / 7);
}

function getQuarter(date) {
  return Math.floor((date.getMonth() + 3) / 3);
}

// ---------- BASE DATES ----------
const currentDate = new Date(); // <-- or new Date("01/07/2026") to test MM/DD/YYYY

// days
const lastDay = new Date(currentDate);
lastDay.setDate(lastDay.getDate() - 1);

const nextDay = new Date(currentDate);
nextDay.setDate(nextDay.getDate() + 1);

// months
const lastMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
const nextMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1);

// years
const lastYearDate = new Date(currentDate.getFullYear() - 1, currentDate.getMonth(), 1);
const nextYearDate = new Date(currentDate.getFullYear() + 1, currentDate.getMonth(), 1);

// ---------- CURRENT ----------
const currentFullDate = currentDate.toLocaleDateString("en-US");
const currentDayNumber = currentDate.getDate();
const currentDayName = currentDate.toLocaleDateString("en-US", { weekday: "long" });
const currentWeek = getISOWeek(currentDate);
const currentMonthNumber = currentDate.getMonth() + 1;
const currentMonthName = currentDate.toLocaleDateString("en-US", { month: "long" });
const currentQuarter = getQuarter(currentDate);
const currentYear = currentDate.getFullYear();

// ---------- LAST DAY ----------
const lastDayFullDate = lastDay.toLocaleDateString("en-US");
const lastDayNumber = lastDay.getDate();
const lastDayName = lastDay.toLocaleDateString("en-US", { weekday: "long" });
const lastWeek = getISOWeek(lastDay);
const lastQuarter = getQuarter(lastDay);
const lastDayYear = lastDay.getFullYear();

// ---------- NEXT DAY ----------
const nextDayFullDate = nextDay.toLocaleDateString("en-US");
const nextDayNumber = nextDay.getDate();
const nextDayName = nextDay.toLocaleDateString("en-US", { weekday: "long" });
const nextWeek = getISOWeek(nextDay);
const nextQuarter = getQuarter(nextDay);
const nextDayYear = nextDay.getFullYear();

// ---------- LAST MONTH ----------
const lastMonthNumber = lastMonth.getMonth() + 1;
const lastMonthName = lastMonth.toLocaleDateString("en-US", { month: "long" });
const lastMonthYear = lastMonth.getFullYear();
const lastMonthQuarter = getQuarter(lastMonth);

// ---------- NEXT MONTH ----------
const nextMonthNumber = nextMonth.getMonth() + 1;
const nextMonthName = nextMonth.toLocaleDateString("en-US", { month: "long" });
const nextMonthYear = nextMonth.getFullYear();
const nextMonthQuarter = getQuarter(nextMonth);

// ---------- LAST & NEXT YEAR ----------
const lastYear = lastYearDate.getFullYear();
const nextYear = nextYearDate.getFullYear();

// ---------- EXAMPLE CHECK ----------
console.log({
  currentFullDate,
  currentMonthName,
  currentYear,
  lastMonthName,
  lastMonthYear,
  nextMonthName,
  nextMonthYear,
  lastYear,
  nextYear
});
    // -----------------------
    // REPLACE PLACEHOLDERS FUNCTION
    // -----------------------
    const replacePlaceholders = (template, data) => {
      return template?.replace(/\[([\w\s]+)\]/g, (match, key) => {
        key = key.trim();
        return data[key] ?? "";
      });
    };

    // -----------------------
    // PROCESS PROPOSALS
    // -----------------------
    for (const proposal of proposals) {
      const acc = proposal.general.account?.[0]; // account array in schema
      if (!acc) continue;

      const account = await Accounts.findById(acc._id).populate("contacts");
      if (!account) continue;

      const placeholderValues = {
        ACCOUNT_NAME: account.accountName || "",

        CURRENT_DAY_FULL_DATE: currentFullDate,
      CURRENT_DAY_NUMBER: currentDayNumber,
      CURRENT_DAY_NAME: currentDayName,
      CURRENT_WEEK: currentWeek,
      CURRENT_MONTH_NUMBER: currentMonthNumber,
      CURRENT_MONTH_NAME: currentMonthName,
      CURRENT_QUARTER: currentQuarter,
      CURRENT_YEAR: currentYear,

      LAST_DAY_FULL_DATE: lastDayFullDate,
      LAST_DAY_NUMBER: lastDayNumber,
      LAST_DAY_NAME: lastDayName,
      LAST_WEEK: lastWeek,
      LAST_MONTH_NUMBER: lastMonthNumber,
      LAST_MONTH_NAME: lastMonthName,
      LAST_QUARTER: lastQuarter,
      LAST_YEAR: lastYear,

      NEXT_DAY_FULL_DATE: nextDayFullDate,
      NEXT_DAY_NUMBER: nextDayNumber,
      NEXT_DAY_NAME: nextDayName,
      NEXT_WEEK: nextWeek,
      NEXT_MONTH_NUMBER: nextMonthNumber,
      NEXT_MONTH_NAME: nextMonthName,
      NEXT_QUARTER: nextQuarter,
      NEXT_YEAR: nextYear
      };

      // -----------------------
      // APPLY TO PROPOSAL FIELDS
      // -----------------------

      // ? proposalName (correct schema path)
      if (proposal.general?.proposalName) {
        proposal.general.proposalName = replacePlaceholders(
          proposal.general.proposalName,
          placeholderValues
        );
      }

      // ? Introduction
      if (proposal.introduction?.title) {
        proposal.introduction.title = replacePlaceholders(
          proposal.introduction.title,
          placeholderValues
        );
      }
      if (proposal.introduction?.description) {
        proposal.introduction.description = replacePlaceholders(
          proposal.introduction.description,
          placeholderValues
        );
      }

      // ? Terms
      if (proposal.terms?.title) {
        proposal.terms.title = replacePlaceholders(
          proposal.terms.title,
          placeholderValues
        );
      }
      if (proposal.terms?.description) {
        proposal.terms.description = replacePlaceholders(
          proposal.terms.description,
          placeholderValues
        );
      }
    }

    res.json({ proposallist: proposals });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single proposal
router.get('/:id', async (req, res) => {
  try {
    const proposal = await StepperForm.findById(req.params.id);
    if (!proposal) {
      return res.status(404).json({ error: 'Proposal not found' });
    }
    res.json(proposal);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
// Update proposal by ID
router.put('/:id', async (req, res) => {
  try {
    const proposal = await StepperForm.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    
    if (!proposal) {
      return res.status(404).json({ error: 'Proposal not found' });
    }
    
    res.json(proposal);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
// Delete proposal
//router.delete('/:id', async (req, res) => {
 // try {
  //  const proposal = await StepperForm.findByIdAndDelete(req.params.id);
  //  if (!proposal) {
    //  return res.status(404).json({ error: 'Proposal not found' });
  //  }
 //   res.json({ message: 'Proposal deleted successfully' });
//  } catch (error) {
  //  res.status(500).json({ error: error.message });
  //}
//});

//delete multiple
router.delete("/delete-multiple", async (req, res) => {
  try {
    const { proposalIds } = req.body;

    console.log("proposalIds:", proposalIds);

    if (!Array.isArray(proposalIds) || proposalIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Provide at least one proposalId in an array",
      });
    }

    const deleteResult = await StepperForm.deleteMany({
      _id: { $in: proposalIds },
    });

    if (deleteResult.deletedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "No proposals found",
      });
    }

    res.status(200).json({
      success: true,
      message: `${deleteResult.deletedCount} proposal(s) deleted successfully`,
    });
  } catch (error) {
    console.error("Error deleting proposals:", error);
    res.status(500).json({
      success: false,
      message: "Error deleting proposals",
      error: error.message,
    });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const deleteResult = await StepperForm.deleteMany({
      _id: req.params.id,
    });

    if (deleteResult.deletedCount === 0) {
      return res.status(404).json({ error: "Proposal not found" });
    }

    res.json({
      message: "Proposal deleted successfully",
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


// Get proposals by account ID
//router.get('/byaccount/:accountId', async (req, res) => {
 // try {
    //const { accountId } = req.params;

   // const proposals = await StepperForm.find({
    //  "general.account": accountId,
    //  active: true   // optional: only active
   // }).sort({ createdAt: -1 });

    //if (!proposals || proposals.length === 0) {
   //   return res.status(404).json({ message: "No proposals found for this account" });
  //  }

  //  res.json({ proposallist: proposals });
  //} catch (error) {
  //  res.status(500).json({ error: error.message });
  //}
//});
// Get proposals by multiple account IDs
//router.get('/byaccount/:accountIds', async (req, res) => {
 // try {
    // accountIds could be comma-separated, e.g. "id1,id2,id3"
   // const accountIds = req.params.accountIds.split(',');

   // const proposals = await StepperForm.find({
    //  "general.account": { $in: accountIds },
    //  active: true  // optional filter
   // }).populate({
      //  path: "general.account",
       // select: "_id accountName", // only include these fields
     // }).sort({ createdAt: -1 });

   // if (!proposals || proposals.length === 0) {
   //   return res.status(404).json({ message: "No proposals found for these accounts" });
  //  }

   // res.json({ proposallist: proposals });
  // } catch (error) {
   // res.status(500).json({ error: error.message });
 // }
// });
router.get('/byaccount/:accountIds', async (req, res) => {
  try {
    // accountIds could be comma-separated, e.g. "id1,id2,id3"
    const accountIds = req.params.accountIds.split(',');

    const proposals = await StepperForm.find({
      "general.account": { $in: accountIds },
      active: true  // optional filter
    }).populate({
        path: "general.account",
        select: "_id accountName", // only include these fields
      }).sort({ createdAt: -1 });

    if (!proposals || proposals.length === 0) {
      return res.status(404).json({ message: "No proposals found for these accounts" });
    }

   // ---------- UTILITIES ----------
function getISOWeek(date) {
  const tmp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  return Math.ceil((((tmp - yearStart) / 86400000) + 1) / 7);
}

function getQuarter(date) {
  return Math.floor((date.getMonth() + 3) / 3);
}

// ---------- BASE DATES ----------
const currentDate = new Date(); // <-- or new Date("01/07/2026") to test MM/DD/YYYY

// days
const lastDay = new Date(currentDate);
lastDay.setDate(lastDay.getDate() - 1);

const nextDay = new Date(currentDate);
nextDay.setDate(nextDay.getDate() + 1);

// months
const lastMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
const nextMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1);

// years
const lastYearDate = new Date(currentDate.getFullYear() - 1, currentDate.getMonth(), 1);
const nextYearDate = new Date(currentDate.getFullYear() + 1, currentDate.getMonth(), 1);

// ---------- CURRENT ----------
const currentFullDate = currentDate.toLocaleDateString("en-US");
const currentDayNumber = currentDate.getDate();
const currentDayName = currentDate.toLocaleDateString("en-US", { weekday: "long" });
const currentWeek = getISOWeek(currentDate);
const currentMonthNumber = currentDate.getMonth() + 1;
const currentMonthName = currentDate.toLocaleDateString("en-US", { month: "long" });
const currentQuarter = getQuarter(currentDate);
const currentYear = currentDate.getFullYear();

// ---------- LAST DAY ----------
const lastDayFullDate = lastDay.toLocaleDateString("en-US");
const lastDayNumber = lastDay.getDate();
const lastDayName = lastDay.toLocaleDateString("en-US", { weekday: "long" });
const lastWeek = getISOWeek(lastDay);
const lastQuarter = getQuarter(lastDay);
const lastDayYear = lastDay.getFullYear();

// ---------- NEXT DAY ----------
const nextDayFullDate = nextDay.toLocaleDateString("en-US");
const nextDayNumber = nextDay.getDate();
const nextDayName = nextDay.toLocaleDateString("en-US", { weekday: "long" });
const nextWeek = getISOWeek(nextDay);
const nextQuarter = getQuarter(nextDay);
const nextDayYear = nextDay.getFullYear();

// ---------- LAST MONTH ----------
const lastMonthNumber = lastMonth.getMonth() + 1;
const lastMonthName = lastMonth.toLocaleDateString("en-US", { month: "long" });
const lastMonthYear = lastMonth.getFullYear();
const lastMonthQuarter = getQuarter(lastMonth);

// ---------- NEXT MONTH ----------
const nextMonthNumber = nextMonth.getMonth() + 1;
const nextMonthName = nextMonth.toLocaleDateString("en-US", { month: "long" });
const nextMonthYear = nextMonth.getFullYear();
const nextMonthQuarter = getQuarter(nextMonth);

// ---------- LAST & NEXT YEAR ----------
const lastYear = lastYearDate.getFullYear();
const nextYear = nextYearDate.getFullYear();

// ---------- EXAMPLE CHECK ----------
console.log({
  currentFullDate,
  currentMonthName,
  currentYear,
  lastMonthName,
  lastMonthYear,
  nextMonthName,
  nextMonthYear,
  lastYear,
  nextYear
});
    // Replace placeholders function (exactly as in your first code)
    const replacePlaceholders = (template, data) => {
      return template.replace(/\[([\w\s]+)\]/g, (match, placeholder) => {
        return data[placeholder.trim()] || "";
      });
    };

    // Process proposals to replace placeholders in proposal names
    const processedProposals = proposals.map(proposal => {
      const proposalObj = proposal.toObject();
      const originalProposalName = proposalObj.general?.proposalName || "Proposal Document";
      
      // Get account name - handle both single account and array of accounts
      let accountName = "";
      if (proposalObj.general?.account) {
        if (Array.isArray(proposalObj.general.account)) {
          // If it's an array of accounts, use the first one
          accountName = proposalObj.general.account[0]?.accountName || "";
        } else {
          // If it's a single account object
          accountName = proposalObj.general.account?.accountName || "";
        }
      }

      //console.log("Original proposal name:", originalProposalName);
     // console.log("Account name:", accountName);

      // Use replacePlaceholders for proposal name
      const processedProposalName = replacePlaceholders(originalProposalName, {
        ACCOUNT_NAME: accountName,
      CURRENT_DAY_FULL_DATE: currentFullDate,
      CURRENT_DAY_NUMBER: currentDayNumber,
      CURRENT_DAY_NAME: currentDayName,
      CURRENT_WEEK: currentWeek,
      CURRENT_MONTH_NUMBER: currentMonthNumber,
      CURRENT_MONTH_NAME: currentMonthName,
      CURRENT_QUARTER: currentQuarter,
      CURRENT_YEAR: currentYear,

      LAST_DAY_FULL_DATE: lastDayFullDate,
      LAST_DAY_NUMBER: lastDayNumber,
      LAST_DAY_NAME: lastDayName,
      LAST_WEEK: lastWeek,
      LAST_MONTH_NUMBER: lastMonthNumber,
      LAST_MONTH_NAME: lastMonthName,
      LAST_QUARTER: lastQuarter,
      LAST_YEAR: lastYear,

      NEXT_DAY_FULL_DATE: nextDayFullDate,
      NEXT_DAY_NUMBER: nextDayNumber,
      NEXT_DAY_NAME: nextDayName,
      NEXT_WEEK: nextWeek,
      NEXT_MONTH_NUMBER: nextMonthNumber,
      NEXT_MONTH_NAME: nextMonthName,
      NEXT_QUARTER: nextQuarter,
      NEXT_YEAR: nextYear
      });

      console.log("Processed proposal name:", processedProposalName);

      // Return the proposal with processed name while keeping all other fields
      return {
        ...proposalObj,
        general: {
          ...proposalObj.general,
          proposalName: processedProposalName
        }
      };
    });

    res.json({ proposallist: processedProposals });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
// Auto-create proposals for multiple accounts using template data
router.post("/automation", async (req, res) => {
  try {
    const { proposalTemp, account } = req.body;

    if (!proposalTemp || !Array.isArray(account) || account.length === 0) {
      return res.status(400).json({
        error: "proposalTemp and account array are required",
      });
    }

    /* ---------------- TEMPLATE ---------------- */
    const template = await ProposalTemplate.findById(proposalTemp).lean();
    if (!template) {
      return res.status(404).json({ error: "Template not found" });
    }

    const createdProposals = [];
    const missingAccounts = [];

    /* ---------------- LOOP ACCOUNTS ---------------- */
    for (const accId of account) {
      /* -------- CREATE PROPOSAL -------- */
      const proposalData = {
        general: {
          skipStepper: template.general.skipStepper,
          introductionEnabled: template.general.introductionEnabled,
          termsEnabled: template.general.termsEnabled,
          servicesEnabled: template.general.servicesEnabled,
          paymentsEnabled: template.general.paymentsEnabled,
          proposalTemp,
          account: [accId],
          proposalName: template.general.proposalName,
          teamMembers: template.general.teamMembers || [],
        },
        introduction: template.introduction,
        terms: template.terms,
        services: {
          option: template.services?.option || "",
          invoices: template.services?.invoices || [],
          itemizedData: template.services?.itemizedData || {},
        },
        payments: template.payments || {},
        status: "Pending",
        active: true,
      };

      const newProposal = await StepperForm.create(proposalData);
      createdProposals.push(newProposal);

      /* -------- FETCH ACCOUNT -------- */
      const accDoc = await Accounts.findById(accId)
        .populate("contacts.contact")
        .lean();

      if (!accDoc) continue;

      const contacts = Array.isArray(accDoc.contacts) ? accDoc.contacts : [];

      /* -------- CHECK EMAIL EXISTENCE -------- */
      let hasAnyEmail = false;

      for (const item of contacts) {
        if (item.contact?.email) {
          hasAnyEmail = true;
          break;
        }
      }

      // ?? ADMIN CONDITION (ONLY THIS)
      if (contacts.length > 0 && !hasAnyEmail) {
        missingAccounts.push(accDoc.accountName);
        continue;
      }

      /* -------- SEND PROPOSAL EMAILS -------- */
      const proposalLink = `https://www.snptaxes.com/client/proposal/${newProposal._id}`;
      const proposalName = proposalData.general.proposalName || "Proposal Document";

      for (const item of contacts) {
        if (!item.canNotify) continue;
        if (!item.contact?.email) continue;

        await transporter.sendMail({
          from: process.env.EMAIL,
          to: "nag.venkata@snpsofttech.com", // testing
          subject: `Review & Sign Document: ${proposalName}`,
          html: `
            <p><b>${proposalName}</b></p>
            <p>You have a new proposal to review and sign.</p>

            <a href="${proposalLink}"
              style="padding:10px 20px;background:#007bff;color:white;
              text-decoration:none;border-radius:6px;font-weight:bold;">
              Review & Sign
            </a>

            <p>If the button does not work, open this link:</p>
            <p><a href="${proposalLink}">${proposalLink}</a></p>
          `,
        });
      }
    }

    /* ---------------- ADMIN NOTIFICATION ---------------- */
    if (missingAccounts.length > 0) {
      await transporter.sendMail({
        from: process.env.EMAIL,
        to: process.env.EMAIL,
        subject: "?? Proposal not delivered - Contact email missing (Automation)",
        html: `
          <p>The following accounts have no contacts with  email:</p>
          <p><b>${missingAccounts.join(", ")}</b></p>
          <p>Template Used: ${template.general?.proposalName}</p>
        `,
      });
    }

    /* ---------------- RESPONSE ---------------- */
    res.status(201).json({
      message: "Automation run successful",
      proposals: createdProposals,
      missingAccounts,
    });
  } catch (error) {
    console.error("? Automation error:", error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/automationold', async (req, res) => {
  try {
    const { proposalTemp, account } = req.body;

    if (!proposalTemp || !Array.isArray(account) || account.length === 0) {
      return res.status(400).json({
        error: "proposalTemp and account array are required"
      });
    }

    // Find template proposal
    const template = await ProposalTemplate.findById(proposalTemp);
    if (!template) {
      return res.status(404).json({ error: "Template not found" });
    }

    let createdProposals = [];
    let missingAccounts = [];

    for (const accId of account) {
      // -----------------------------------
      // 1??  Create proposal from the template
      // -----------------------------------
      const proposalData = {
        general: {
          skipStepper: template.general.skipStepper,
          introductionEnabled: template.general.introductionEnabled,
          termsEnabled: template.general.termsEnabled,
          servicesEnabled: template.general.servicesEnabled,
          paymentsEnabled: template.general.paymentsEnabled,
          proposalTemp: proposalTemp,
          account: [accId],
          proposalName: template.general.proposalName,
          teamMembers: template.general.teamMembers || []
        },

        introduction: template.introduction,
        terms: template.terms,
        services: {
          option: template.services?.option || "",
          invoices: template.services?.invoices || [],
          itemizedData: template.services?.itemizedData || {}
        },
        payments: template.payments || {},
        status: "Pending",
        active: true
      };

      const newProposal = new StepperForm(proposalData);
      await newProposal.save();
      createdProposals.push(newProposal);

      // -----------------------------------
      // 2??  FIND ACCOUNT + CONTACTS
      // -----------------------------------
      const accDoc = await Accounts.findById(accId)
        .populate("contacts.contact")
        .lean();

      if (!accDoc) continue;

      const proposalLink = `https://www.snptaxes.com/client/proposal/${newProposal._id}`;
      const proposalName = proposalData.general.proposalName || "Proposal Document";

      let delivered = false;

      // -----------------------------------
      // 3??  Send email to all valid contacts
      // -----------------------------------
      for (const item of accDoc.contacts) {
        if (!item.canNotify) continue;
        if (!item.contact?.email) continue;

        await transporter.sendMail({
          from: process.env.EMAIL,
         // to: item.contact.email,
to:"nag.venkata@snpsofttech.com",
          subject: `Review & Sign Document: ${proposalName}`,
          html: `
            <p><b>${proposalName}</b></p>
            <p>You have a new proposal to review and sign.</p>

            <a href="${proposalLink}"
              style="padding:10px 20px;background:#007bff;color:white;
              text-decoration:none;border-radius:6px;font-weight:bold;">
              Review & Sign
            </a>

            <p>If the button does not work, open this link:</p>
            <p><a href="${proposalLink}">${proposalLink}</a></p>
          `
        });

        console.log(`?? Proposal email sent to ${item.contact.email}`);
        delivered = true;
      }

      // -----------------------------------
      // 4??  Track accounts with no valid contacts
      // -----------------------------------
      if (!delivered) {
        missingAccounts.push(accDoc.accountName);
      }
    }

    // -----------------------------------
    // 5?? Notify admin if any accounts had no emails
    // -----------------------------------
    if (missingAccounts.length > 0) {
      await transporter.sendMail({
        from: process.env.EMAIL,
        to: process.env.EMAIL,
        subject: "? Proposal not delivered - No valid contacts (Automation)",
        html: `
          <p>The following accounts have NO contacts with a login + email:</p>
          <p><b>${missingAccounts.join(", ")}</b></p>
          <p>Template Used: ${template.general?.proposalName}</p>
        `
      });

      console.log("? Admin notified about missing contacts during automation");
    }

    // -----------------------------------
    // 6?? Response
    // -----------------------------------
    res.status(201).json({
      message: "Automation run successful. Proposals created & emails processed.",
      proposals: createdProposals,
      missingAccounts
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const buildProposalHtml = (proposal) => {
  const {
    general,
    introduction,
    terms,
    services,
    payments,
    status,
    signature,
    signedAt,
  } = proposal;

  // ---------- INTRODUCTION ----------
  const introHtml =
    general?.introductionEnabled
      ? `
        <h2>Introduction</h2>
        ${introduction?.description || ""}
        <hr/>
      `
      : "";

  // ---------- TERMS ----------
  const termsHtml =
    general?.termsEnabled
      ? `
        <h2>Terms & Conditions</h2>
        ${terms?.description || ""}
        <hr/>
      `
      : "";

  // ---------- SERVICES ----------
  let servicesHtml = "";

  if (general?.servicesEnabled && services?.option === "services") {
    servicesHtml = `
      <h2>Services</h2>
      <table width="100%" border="1" cellspacing="0" cellpadding="6">
        <thead>
          <tr>
            <th align="left">Service</th>
            <th align="right">Rate</th>
            <th align="right">Qty</th>
            <th align="right">Tax</th>
            <th align="right">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${services?.itemizedData?.lineItems
            ?.map((item) => {
              const rate = Number(item.rate || 0);
              const qty = Number(item.quantity || 1);
              const taxRate = services?.itemizedData?.taxRate || 0;
              const base = rate * qty;
              const tax = item.tax ? (base * taxRate) / 100 : 0;
              const total = base + tax;

              return `
                <tr>
                  <td>
                    <b>${item.productorService}</b><br/>
                    <small>${item.description || ""}</small>
                  </td>
                  <td align="right">$${rate.toFixed(2)}</td>
                  <td align="right">${qty}</td>
                  <td align="right">$${tax.toFixed(2)}</td>
                  <td align="right">$${total.toFixed(2)}</td>
                </tr>
              `;
            })
            .join("")}
        </tbody>
      </table>

      <p style="text-align:right; font-weight:bold;">
        Total: $${services?.itemizedData?.totalAmount?.toFixed(2)}
      </p>
      <hr/>
    `;
  }

  // ---------- PAYMENTS ----------
  const paymentsHtml =
    general?.paymentsEnabled
      ? `
        <h2>Payments</h2>
        <p><b>Method:</b> ${payments?.method}</p>
        <p><b>Amount:</b> $${payments?.amount}</p>
        <hr/>
      `
      : "";

  // ---------- SIGNATURE ----------
  let signatureHtml = `
    <h2>Sign & Accept</h2>
    <p style="color:red;">Proposal not signed yet.</p>
  `;

  if (status === "Signed") {
    signatureHtml = `
      <h2>Sign & Accept</h2>
      <p><b>Signed on:</b> ${new Date(signedAt).toLocaleString()}</p>
      ${
        signature?.startsWith("data:image")
          ? `<img src="${signature}" style="max-width:300px;border:1px solid #ccc;" />`
          : `<div style="font-family:cursive;font-size:22px;border:1px solid #ccc;padding:10px;">
              ${signature}
            </div>`
      }
    `;
  }

  return `
    <html>
      <head>
        <style>
          body { font-family: Arial; font-size: 12px; padding: 30px; }
          h1 { text-align: center; }
          h2 { margin-top: 25px; }
          table { width: 100%; border-collapse: collapse; }
        </style>
      </head>
      <body>
        <h1>${general?.proposalName || "Proposal"}</h1>
        ${introHtml}
        ${termsHtml}
        ${servicesHtml}
        ${paymentsHtml}
        ${signatureHtml}
      </body>
    </html>
  `;
};

const generateSignedProposalPdf = async (proposal) => {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: "A4", margin: 40 });
      const buffers = [];

      doc.on("data", buffers.push.bind(buffers));
      doc.on("end", () => resolve(Buffer.concat(buffers)));

      const {
        general,
        introduction,
        terms,
        services,
        payments,
        status,
        signature,
        signedAt,
      } = proposal;

      // ---------- TITLE ----------
      doc.fontSize(18).text(general?.proposalName || "Proposal", {
        align: "center",
      });
      doc.moveDown(2);

      // ---------- INTRODUCTION ----------
      if (general?.introductionEnabled && introduction?.description) {
        doc.fontSize(14).text("Introduction", { underline: true });
        doc.moveDown(0.5);
        doc.fontSize(11).text(stripHtml(introduction.description));
        doc.moveDown();
      }

      // ---------- TERMS ----------
      if (general?.termsEnabled && terms?.description) {
        doc.fontSize(14).text("Terms & Conditions", { underline: true });
        doc.moveDown(0.5);
        doc.fontSize(11).text(stripHtml(terms.description));
        doc.moveDown();
      }

      // ---------- SERVICES ----------
      if (
        general?.servicesEnabled &&
        services?.option === "services" &&
        services?.itemizedData?.lineItems?.length
      ) {
        doc.fontSize(14).text("Services", { underline: true });
        doc.moveDown();

        services.itemizedData.lineItems.forEach((item, i) => {
          const rate = Number(item.rate || 0);
          const qty = Number(item.quantity || 1);
          const taxRate = services.itemizedData.taxRate || 0;
          const base = rate * qty;
          const tax = item.tax ? (base * taxRate) / 100 : 0;
          const total = base + tax;

          doc
            .fontSize(11)
            .text(
              `${i + 1}. ${item.productorService} — $${total.toFixed(2)}`
            );
        });

        doc.moveDown();
        doc
          .fontSize(12)
          .text(
            `Total: $${services.itemizedData.totalAmount.toFixed(2)}`,
            { align: "right" }
          );
        doc.moveDown();
      }

      // ---------- PAYMENTS ----------
      if (general?.paymentsEnabled && payments) {
        doc.fontSize(14).text("Payments", { underline: true });
        doc.moveDown(0.5);
        doc.fontSize(11).text(`Method: ${payments.method}`);
        doc.text(`Amount: $${payments.amount}`);
        doc.moveDown();
      }

      // ---------- SIGNATURE ----------
      doc.fontSize(14).text("Sign & Accept", { underline: true });
      doc.moveDown();

      if (status === "Signed") {
        doc.fontSize(11).text(
          `Signed on: ${new Date(signedAt).toLocaleString()}`
        );
        doc.moveDown();

        if (signature?.startsWith("data:image")) {
          const base64 = signature.split(",")[1];
          const imgBuffer = Buffer.from(base64, "base64");

          doc.image(imgBuffer, {
            width: 200,
            border: 1,
          });
        } else if (signature) {
          doc
            .font("Times-Italic")
            .fontSize(22)
            .text(signature, {
              width: 300,
              align: "left",
            });
        }
      } else {
        doc.fontSize(11).fillColor("red").text("Proposal not signed yet.");
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
};
const stripHtml = (html = "") =>
  html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

// ? SIGN PROPOSAL CONTROLLER
router.post("/sign/:id", async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(404).json({ error: "Invalid Proposal ID" });
  }

  try {
    const { signature, signedAt, signedBy } = req.body;

    // Update the proposal
    await StepperForm.findByIdAndUpdate(id, {
      $set: {
        signature,
        signedAt: new Date(signedAt),
        signedBy,
        status: "Signed",
      },
    });

    // Fetch updated proposal with relationships
    const updatedProposal = await StepperForm.findById(id)
      .populate({
        path: "signedBy",
        model: "clientAccount",
        select: "accountName",
      })
      .populate({
        path: "general.account",
        model: "clientAccount",
        populate: {
          path: "adminUserId",
          model: "User",
          select: "emailSyncEmail email username",
        },
      })
      .lean();
console.log("updatedProposal",updatedProposal)
    if (!updatedProposal) {
      return res.status(404).json({ error: "Proposal not found" });
    }

    // The account is stored as an array under general.account[]
    const account = Array.isArray(updatedProposal.general.account)
      ? updatedProposal.general.account[0]
      : updatedProposal.general.account;

    const adminUser = account?.adminUserId;
const clientId = account?._id
    // Fallback from emailSyncEmail ? email
    const recipientEmail =
      adminUser?.emailSyncEmail?.trim() || adminUser?.email?.trim();

       if (!recipientEmail) {
      throw new Error("No valid email found for admin user");
    }
   // ---------- GENERATE PDF ----------
    const pdfBuffer = await generateSignedProposalPdf(updatedProposal);
    // Compose notification email
    const mailOptions = {
      from: `"Proposal System" <${process.env.EMAIL}>`,
      to: recipientEmail,
      subject: `#${clientId} Proposal Signed by ${
        account?.accountName || "Client"
      }`,
      html: `
               <p>Proposal Signed by ${account?.accountName || "N/A"}</p>
                     <p>Signed at ${new Date(
          updatedProposal.signedAt
        ).toLocaleString()}</p>
      `,
 attachments: [
    {
      filename: `${updatedProposal.general.proposalName}.pdf`,
      content: pdfBuffer,
      contentType: "application/pdf",
    },
  ],
    };

    // Send email notification
    const info = await transporter.sendMail(mailOptions);
    console.log("Email sent:", info.messageId);

    res.status(200).json({
      message: "Proposal signed successfully & admin notified",
      emailSent: true,
      recipient: recipientEmail,
      proposalId: updatedProposal._id,
    });
  } catch (error) {
    console.error("Error in signProposal:", {
      message: error.message,
      stack: error.stack,
    });

    res.status(500).json({
      error: "Failed to complete proposal signing",
      details: error.message,
      emailSent: false,
    });
  }
});

export default router;