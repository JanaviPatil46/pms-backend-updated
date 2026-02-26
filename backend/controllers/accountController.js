
const mongoose = require("mongoose")
const Account = require('../models/AccountNewModel');
const ClientContact = require("../models/ContactNewModel");
const Tag = require('../models/tagModel')
const nodemailer = require("nodemailer");
const { generateAccountCode  } = require("../utils/contactUtils");

require("dotenv").config();

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

// Create account (empty contacts array)
exports.createAccount = async (req, res) => {
  try {
    const { accountName,  clientType, companyName,teamMember,tags,folderTemp,country,streetAddress,city,state,postalCode,adminUserId,active } = req.body;
    const existing = await Account.findOne({ accountName });
    if (existing) return res.status(409).json({ error: "Account name is taken" });
  // ? Generate account code
    const importId = await generateAccountCode(accountName);
    const account = new Account({
      accountName, importId, clientType, companyName,teamMember,tags,folderTemp,country,streetAddress,city,state,postalCode,adminUserId,active 
    });
    await account.save();
    res.status(201).json(account);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};


exports.updateAccount = async (req, res) => {
  try {
    const updatedAccount = await Account.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true }
    );

    if (!updatedAccount)
      return res.status(404).json({ error: "Account not found" });

    res.json({ message: "Account updated successfully", account: updatedAccount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get all accounts
exports.getAccounts = async (req, res) => {
  try {
    const accounts = await Account.find().populate('contacts.contact', 'email').sort({ createdAt: -1 })

    res.json(accounts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
require('../models/tagModel')
require('../models/User')

// Get accounts list by active/archive status
exports.getAccountsList = async (req, res) => {
 try {
    const { active } = req.query; // expects ?active=true or ?active=false

    // Convert string to boolean
    const isActive = active === "true";

    const accounts = await Account.find({ active: isActive })
      .populate("contacts.contact", "email").populate("tags", "tagName tagColour") // populate tags
      .populate("teamMember", "username").sort({ createdAt: -1 });

   res.status(200).json({ accountlist: accounts });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
//exports.getAccountsList = async (req, res) => {
 // try {
  //  const { active } = req.query; // ?active=true or false
   // const isActive = active === "true";

    // find excluded tag IDs
   // const excludedTags = await Tag.find({
   //   tagName: { $in: ["Imported Account", "Incomplete Data"] },
   // }).select("_id");

   // const excludedTagIds = excludedTags.map(tag => tag._id);

   // const accounts = await Account.find({
  //    active: isActive,
   //   tags: { $nin: excludedTagIds }, // ?? exclude accounts with these tags
  //  })
    //  .populate("contacts.contact", "email")
     // .populate("tags", "tagName tagColour")
     // .populate("teamMember", "username")
    //  .sort({ createdAt: -1 });

   // res.status(200).json({ accountlist: accounts });
  //} catch (err) {
  //  res.status(500).json({ error: err.message });
 // }
//};

// ? Get accounts assigned to a specific team member
exports.getAccountsByTeamMember = async (req, res) => {
  try {
    const { userId, active } = req.query; 
    // ?userId=64ae...&active=true

    if (!userId) {
      return res.status(400).json({ error: "userId is required" });
    }

    const isActive = active === "true";

    const accounts = await Account.find({
      teamMember: userId,
      active: isActive
    })
      .populate("contacts.contact", "email")
      .populate("tags", "tagName tagColour")
      .populate("teamMember", "username").sort({ createdAt: -1 });

    res.status(200).json({ success: true, accountlist: accounts });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const jwt = require('jsonwebtoken');
// const Account = require('../models/AccountNewModel');

exports.getAccountById = async (req, res) => {
  try {
    // const token = req.headers.authorization?.split(' ')[1];
    // if (!token) return res.status(401).json({ message: 'Unauthorized' });

    // const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const accountId = req.params.id;

    const account = await Account.findById(accountId).populate({
        path: "contacts.contact",
        populate: {
          path: "tags",
          select: "tagName tagColour"
        }
      }).populate({
        path: "adminUserId",
        select: "email emailSyncEmail"  // <-- SELECT EMAIL HERE
      });
    if (!account) return res.status(404).json({ message: 'Account not found' });

    res.json(account);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

//exports.toggleContactLogin = async (req, res) => {
//  const { accountId, contactId } = req.params;
  //const { canLogin, canNotify, canEmailSync } = req.body; // ? receive all 3

 //try {
   // const account = await Account.findById(accountId);
   //if (!account) return res.status(404).json({ message: "Account not found" });

   // // Find the contact inside the account's contacts array
    //const contactEntry = account.contacts.find(
      //(c) => c.contact.toString() === contactId
   //);

    //if (!contactEntry)
      //return res
        //.status(404)
        //.json({ message: "Contact not found in this account" });

    // ? Update only the field sent from frontend
    //if (canLogin !== undefined) contactEntry.canLogin = canLogin;
    //if (canNotify !== undefined) contactEntry.canNotify = canNotify;
    //if (canEmailSync !== undefined) contactEntry.canEmailSync = canEmailSync;

    //await account.save();

    //res.json({
      //message: "Contact permissions updated",
      //contact: contactEntry,
    //});

 //} catch (err) {
   // console.error(err);
   // res.status(500).json({ message: "Server error" });
  //}
//};
const { sendActivationEmail } = require('../utils/emailService');
exports.toggleContactLogin = async (req, res) => {
  const { accountId, contactId } = req.params;
  const { canLogin, canNotify, canEmailSync } = req.body;
console.log("req.body",req.body)
  try {
    const account = await Account.findById(accountId);
    if (!account) return res.status(404).json({ message: "Account not found" });

    const contactEntry = account.contacts.find(
      (c) => c.contact.toString() === contactId
    );

    if (!contactEntry)
      return res.status(404).json({ message: "Contact not found in this account" });

    // store previous value to detect change
    const previousCanLogin = contactEntry.canLogin;

    // update permissions
    if (canLogin !== undefined) contactEntry.canLogin = canLogin;
    if (canNotify !== undefined) contactEntry.canNotify = canNotify;
    if (canEmailSync !== undefined) contactEntry.canEmailSync = canEmailSync;

    await account.save();

    /* ---------------------------------------------
       AUTO SEND ACTIVATION EMAIL WHEN:
       - canLogin changed from false ? true
    ----------------------------------------------*/
  //  if (canLogin === true && previousCanLogin !== true) {

      // load real contact doc
   //   const contact = await ClientContact.findById(contactId);

   //   if (contact) {

        // OPTIONAL: avoid sending if already activated
        // if (!contact.isActivated) {

        // generate new token
     //   contact.generateActivationToken();
     //   await contact.save();

        // send email
    //    await sendActivationEmail(
         // contact.email,
//"nag.venkata@snpsofttech.com",
      //    contact.activationToken,
       //   `${contact.firstName} ${contact.lastName}`,
       //   "You have been granted access. Please activate your account."
       // );

        // }
    //  }
  //  }
if (canLogin === true && previousCanLogin !== true) {

  const contact = await ClientContact.findById(contactId);
  if (!contact) return;

  // ?? Already activated ? never send again
  //if (contact.isActivated) return;

  const now = new Date();

  // ?? Generate token ONLY if missing or expired
  if (
    !contact.activationToken ||
    !contact.activationTokenExpires ||
    contact.activationTokenExpires < now
  ) {
    contact.generateActivationToken();
    await contact.save();
  }

  // ? Send email with SAME token
  await sendActivationEmail(
   // contact.email,
"nag.venkata@snpsofttech.com",
    contact.activationToken,
    `${contact.firstName} ${contact.lastName}`,
    "You have been granted access. Please activate your account."
  );
}


    res.json({
      message: "Contact permissions updated",
      contact: contactEntry,
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

exports.updateAccountActiveStatus = async (req, res) => {
  try {
    const { ids, active } = req.body; // multiple accounts in bulk

    if (!ids || !Array.isArray(ids)) {
      return res.status(400).json({ message: "Account IDs are required" });
    }

    await Account.updateMany(
      { _id: { $in: ids } },
      { $set: { active } }
    );

    res.json({
      success: true,
      message: active ? "Account activated successfully" : "Account archived successfully",
    });
  } catch (error) {
    console.error("Error updating account:", error);
    res.status(500).json({ message: "Server Error" });
  }
};
// Get accounts with only _id and accountName
exports.getAccountNames = async (req, res) => {
  try {
    const accounts = await Account.find({}, "_id accountName");

    res.status(200).json({
      success: true,
      accounts,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
// Get only ID + name based on active status
//exports.getAccountNamesByStatus = async (req, res) => {
  //try {
    //const { active } = req.query; // ?active=true / ?active=false
    //const isActive = active === "true";

    //const accountlist= await Account.find(
      //{ active: isActive },
      //"_id accountName"
    //);

    //res.status(200).json({ success: true, accountlist});
  //} catch (err) {
    //res.status(500).json({ error: err.message });
  //}
//};
exports.getAccountNamesByStatus = async (req, res) => {
  try {
    const { active } = req.query; // ?active=true / ?active=false
    const isActive = active === "true";

    // Fetch accounts + populate contacts to get emails
    const accountlist = await Account.find(
      { active: isActive },
      "_id accountName contacts"
    )
      .populate({
        path: "contacts.contact",
        select: "email", // only return email field
      })
      .lean();

    // Format response so each account includes array of email IDs
    const formatted = accountlist.map(acc => ({
      _id: acc._id,
      accountName: acc.accountName,
      emails: acc.contacts
        ?.map(c => c?.contact?.email)
        .filter(e => !!e) || []
    }));

    res.status(200).json({ success: true, accountlist: formatted });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.addContactsToAccount = async (req, res) => {
  try {
    const { accountId } = req.params;
    const { contacts } = req.body;

    if (!contacts || !Array.isArray(contacts)) {
      return res.status(400).json({
        success: false,
        message: 'Contacts array is required'
      });
    }

    const account = await Account.findById(accountId);
    if (!account) {
      return res.status(404).json({
        success: false,
        message: 'Account not found'
      });
    }

    // Validate each contact
    const validationErrors = [];
    const contactsToAdd = [];
    const contactIds = [];

    for (const contactData of contacts) {
      if (!contactData.contact) {
        validationErrors.push('Contact ID is required for each contact');
        continue;
      }

      // Check if contact already exists in account
      const existingContact = account.contacts.find(
        c => c.contact.toString() === contactData.contact
      );

      if (existingContact) {
        validationErrors.push(`Contact ${contactData.contact} already exists in this account`);
        continue;
      }

      contactsToAdd.push({
        contact: contactData.contact,
        canLogin: contactData.canLogin || false,
        canNotify: contactData.canNotify !== undefined ? contactData.canNotify : false,
        canEmailSync: contactData.canEmailSync || false
      });

      contactIds.push(contactData.contact);
    }

    if (validationErrors.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: validationErrors
      });
    }

    if (contactsToAdd.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid contacts to add'
      });
    }

    // Add new contacts to account
    account.contacts.push(...contactsToAdd);
    await account.save();

    // Update each contact with the account ID
    await ClientContact.updateMany(
      { _id: { $in: contactIds } },
      { 
        $addToSet: { accountIds: accountId }, // Use $addToSet to avoid duplicates
        $set: { updatedAt: new Date() }
      }
    );

    // Populate the newly added contacts
    //await account.populate('contacts.contact', 'firstName lastName email phone');

    res.status(200).json({
      success: true,
      message: `${contactsToAdd.length} contact(s) added successfully and contacts updated with account reference`,
      data: account.contacts
    });

  } catch (error) {
    console.error('Error adding contacts to account:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};
// @desc    Remove contact from account
// @route   DELETE /api/accounts/:accountId/contact/:contactId
// @access  Private
exports.removeContactFromAccount = async (req, res) => {
  try {
    const { accountId, contactId } = req.params;

    const account = await Account.findById(accountId);
    if (!account) {
      return res.status(404).json({
        success: false,
        message: 'Account not found'
      });
    }

    const contactIndex = account.contacts.findIndex(
      c => c.contact.toString() === contactId
    );

    if (contactIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Contact not found in this account'
      });
    }

    const removedContact = account.contacts.splice(contactIndex, 1)[0];
    await account.save();

    // Also remove the account ID from the contact's accounts array
    await ClientContact.findByIdAndUpdate(
      contactId,
      {
        $pull: { accountIds: accountId } // Remove this account from contact's accounts array
      }
    );

    res.status(200).json({
      success: true,
      message: 'Contact removed from account successfully',
      data: {
        contactId: removedContact.contact,
        accountId: account._id
      }
    });

  } catch (error) {
    console.error('Error removing contact from account:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};
exports.getAccountContacts = async (req, res) => {
  try {
    const { accountId } = req.params;

    const account = await Account.findById(accountId)
      .populate('contacts.contact', 'firstName lastName contactName email phone position department')
      .select('contacts');

    if (!account) {
      return res.status(404).json({
        success: false,
        message: 'Account not found'
      });
    }

    res.status(200).json({
      success: true,
      data: account.contacts,
      count: account.contacts.length
    });

  } catch (error) {
    console.error('Error fetching account contacts:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};
exports.updateAccountTags = async (req, res) => {
  const { id } = req.params;
  const { tags } = req.body; // Expecting an array of tag IDs

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ error: "Invalid Account ID" });
  }

  if (!Array.isArray(tags)) {
    return res.status(400).json({ error: "Tags must be an array" });
  }

  try {
    const account = await Account.findById(id);

    if (!account) {
      return res.status(404).json({ error: "No such Account" });
    }

    // Update only the tags field
    account.tags = tags;
    await account.save();

    res.status(200).json({ message: "Account tags updated successfully", account });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.deleteMultipleAccounts = async (req, res) => {
  try {
    const { accountIds } = req.body;

    if (!Array.isArray(accountIds) || accountIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Provide at least one accountId in an array",
      });
    }

    // Get all accounts being deleted
    const accounts = await Account.find({ _id: { $in: accountIds } });

    if (accounts.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No accounts found",
      });
    }

    // Collect all contact IDs linked to the accounts
    const allContactIds = accounts.flatMap(acc =>
      acc.contacts.map(contact => contact.contact)
    );

    // Remove account references from contacts
    if (allContactIds.length > 0) {
      await ClientContact.updateMany(
        { _id: { $in: allContactIds } },
        { $pull: { accountIds: { $in: accountIds } } } // Remove each account id
      );
    }

    // Delete all accounts
    const deleteResult = await Account.deleteMany({ _id: { $in: accountIds } });

    res.status(200).json({
      success: true,
      message: `${deleteResult.deletedCount} account(s) deleted successfully`,
    });

  } catch (error) {
    console.error("Error deleting accounts:", error);
    res.status(500).json({
      success: false,
      message: "Error deleting accounts",
      error: error.message,
    });
  }
};

exports.sendBulkEmails = async (req, res) => {
  const { selectedAccounts, emailtemplateid, notificationemail, emailsubject, emailbody } = req.body;
  console.log("request body", req.body);

  if (!emailtemplateid || !selectedAccounts?.length) {
    return res.status(400).json({ status: 400, message: "Please provide all data." });
  }

  try {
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


    // ?? Setup mail transporter
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL,
        pass: process.env.EMAIL_PASSWORD,
      },
      tls: { rejectUnauthorized: false },
    });

    let totalEmails = 0;
    let emailsSent = 0;
    let missingContacts = [];

    for (const accountId of selectedAccounts) {
      const account = await Account.findById(accountId).populate("contacts.contact");
      if (!account) continue;

     for (const contactObj of account.contacts) {
        const contact = contactObj.contact;
        if (!contact || !contact.email) {
          missingContacts.push(account.accountName);
          continue;
        }
        totalEmails++;

       if (contactObj.canNotify === true) {

          const replacePlaceholders = (template, data) =>
            template.replace(/\[([\w\s]+)\]/g, (_, key) => data[key.trim()] || "");

          const placeholders = {
            ACCOUNT_NAME: account.accountName,
             FIRST_NAME: contact.firstName,
              MIDDLE_NAME: contact.middleName,
              LAST_NAME: contact.lastName,
              CONTACT_NAME: contact.contactName,
              COMPANY_NAME: contact.companyName,
              COUNTRY: contact.country?.name,
              STREET_ADDRESS: contact.streetAddress,
              STATEPROVINCE: contact.state,
              PHONE_NUMBER: contact.phoneNumbers,
              ZIPPOSTALCODE: contact.postalCode,
              CITY: contact.city,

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

          const mailBody = replacePlaceholders(emailbody, placeholders);
          const mailSubject = replacePlaceholders(emailsubject, placeholders);

          const htmlPage = `
            <!doctype html>
            <html lang="en">
            <body style="font-family:Arial,sans-serif;padding:20px;color:#333;">
              <h2 style="color:#2e6c80;">${mailSubject}</h2>
              <div>${mailBody}</div>
              <p style="margin-top:30px;">Regards,<br><b>SNP Tax & Financials</b></p>
            </body>
            </html>`;

          try {
            await transporter.sendMail({
              from: process.env.EMAIL,
            //  to: contact.email,
to:"nag.venkata@snpsofttech.com",
              subject: mailSubject,
              html: htmlPage,
            });
            emailsSent++;
          } catch (err) {
            console.error("? Error sending to:", contact.email, err.message);
          }
        } else {
          console.log(`Skipped ${contact.email} - emailSync is false`);
        }
      }
    }

    // ?? Notify admin after all
    if (notificationemail) {
      await transporter.sendMail({
        from: process.env.EMAIL,
        to: notificationemail,
        subject: "Bulk Email Sending Complete",
        html: `
          <p><b>Bulk Email Report</b></p>
          <p>? Emails Sent: ${emailsSent}</p>
          <p>?? Total Accounts: ${selectedAccounts.length}</p>
          <p>?? Missing/Invalid Contacts: ${missingContacts.join(", ") || "None"}</p>
        `,
      });
    }

    res.status(200).json({
      status: 200,
      message: "Bulk email process completed",
      summary: { totalEmails, emailsSent, missingContacts },
    });
  } catch (error) {
    console.error("Error sending bulk emails:", error);
    res.status(500).json({ status: 500, message: "Server error", error: error.message });
  }
};
exports.sendComposeEmailWithPlaceholders = async (req, res) => {
  const { clientEmail, emailsubject, emailbody, accountId } = req.body;

  if (!clientEmail?.length || !emailsubject || !emailbody || !accountId) {
    return res.status(400).json({
      status: 400,
      message: "Missing required data",
    });
  }

  try {
    // ?? Get Account Name
    const account = await Account.findById(accountId);
    const ACCOUNT_NAME = account?.accountName || "";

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

    // ---------- DATES ----------
    const currentDate = new Date();
    const currentFullDate = currentDate.toLocaleDateString("en-US");
    const currentDayNumber = currentDate.getDate();
    const currentDayName = currentDate.toLocaleDateString("en-US", { weekday: "long" });
    const currentWeek = getISOWeek(currentDate);
    const currentMonthNumber = currentDate.getMonth() + 1;
    const currentMonthName = currentDate.toLocaleDateString("en-US", { month: "long" });
    const currentQuarter = getQuarter(currentDate);
    const currentYear = currentDate.getFullYear();

    // ---------- MAIL SETUP ----------
    const transporter = nodemailer.createTransport({
      service: "gmail",
     auth: {
      //  user: "support@snptaxandfinancials.com",      // hardcoded sender
      //  pass: "flni veia wext jwzv"         // Gmail App Password
 user: "silpa@snptaxandfinancials.com", // hardcoded sender
        pass: "ogdp bgji mckz oiis", // Gmail App Password

      },
      tls: { rejectUnauthorized: false },
    });

    const replacePlaceholders = (template, data) =>
      template.replace(/\[([\w\s]+)\]/g, (_, key) => data[key.trim()] || "");

    let emailsSent = 0;
    let failed = [];

    for (const email of clientEmail) {
      if (!email) continue;

      // ?? Get Contact Details
      const contact = await ClientContact.findOne({ email });

      const placeholders = {
        ACCOUNT_NAME: ACCOUNT_NAME,

        FIRST_NAME: contact?.firstName || "",
        MIDDLE_NAME: contact?.middleName || "",
        LAST_NAME: contact?.lastName || "",
        CONTACT_NAME: contact?.contactName || "",
        COMPANY_NAME: contact?.companyName || "",
        COUNTRY: contact?.country?.name || "",
        STREET_ADDRESS: contact?.streetAddress || "",
        STATEPROVINCE: contact?.state || "",
        PHONE_NUMBER: contact?.phoneNumbers || "",
        ZIPPOSTALCODE: contact?.postalCode || "",
        CITY: contact?.city || "",

        CURRENT_DAY_FULL_DATE: currentFullDate,
        CURRENT_DAY_NUMBER: currentDayNumber,
        CURRENT_DAY_NAME: currentDayName,
        CURRENT_WEEK: currentWeek,
        CURRENT_MONTH_NUMBER: currentMonthNumber,
        CURRENT_MONTH_NAME: currentMonthName,
        CURRENT_QUARTER: currentQuarter,
        CURRENT_YEAR: currentYear,
      };

      const finalSubject = replacePlaceholders(emailsubject, placeholders);
      const finalBody = replacePlaceholders(emailbody, placeholders);

      const htmlPage = `
        <!doctype html>
        <html>
        <body style="font-family:Arial;padding:20px;color:#333;">
          <h2 style="color:#2e6c80;">${finalSubject}</h2>
          <div>${finalBody}</div>
                 </body>
        </html>
      `;

      try {
        await transporter.sendMail({
          from: process.env.EMAIL,
         // to: email,
to: clientEmail.join(","),

          subject: finalSubject,
          html: finalBody,
        });

        emailsSent++;
        console.log("Email sent to:", email);
      } catch (err) {
        console.error("Failed to send to:", email, err.message);
        failed.push(email);
      }
    }

    res.status(200).json({
      status: 200,
      message: "Emails processed successfully",
      emailsSent,
      failed,
    });

  } catch (error) {
    console.error("Compose email error:", error);
    res.status(500).json({
      status: 500,
      message: "Server error",
      error: error.message,
    });
  }
};


exports.assignBulkTagsToMultipleAccount = async (req, res) => {
  const { accounts, tags } = req.body;

  
  try {
    await Account.updateMany(
      { _id: { $in: accounts } },
      { $addToSet: { tags: { $each: tags } } } // avoids duplicates
    );

    res.status(200).json({ message: "Tags assigned successfully." });
  } catch (error) {
    console.error("Error assigning tags:", error);
    res
      .status(500)
      .json({ message: "Error assigning tags", error: error.message });
  }
};

/**
 * Remove bulk tags from multiple accounts
 */
exports.removeBulkTagsFromAccounts = async (req, res) => {
  const { accounts, tags } = req.body;

   try {
    await Account.updateMany(
      { _id: { $in: accounts } },
      { $pull: { tags: { $in: tags } } } // removes matching tags
    );

    res.status(200).json({ message: "Tags removed successfully." });
  } catch (error) {
    console.error("Error removing tags:", error);
    res
      .status(500)
      .json({ message: "Error removing tags", error: error.message });
  }
};
/**
 * Assign multiple team members to multiple accounts
 */
exports.assignTeamMembersToMultipleAccounts = async (req, res) => {
  const { accounts, teamMembers } = req.body;

 
  try {
    const result = await Account.updateMany(
      { _id: { $in: accounts } },
      { $addToSet: { teamMember: { $each: teamMembers } } } // avoids duplicates
    );

    res.status(200).json({
      message: "Team members assigned successfully.",
      matched: result.matchedCount,
      modified: result.modifiedCount,
    });
  } catch (error) {
    console.error("Error assigning team members:", error);
    res
      .status(500)
      .json({ message: "Error assigning team members", error: error.message });
  }
};
// Get accounts which have ONLY "Imported Account" & "Incomplete Data" tags
exports.getAccountsWithImportedAndIncompleteTags = async (req, res) => {
  try {
    const importedTagId = "69425a8af7dd56fe66fd8538";
    const incompleteTagId = "69425aacf7dd56fe66fd853a";

    const accounts = await Account.find({
      tags: {
        $all: [importedTagId, incompleteTagId], // must contain both
     //   $size: 2 // must contain ONLY these two
      }
    })
      .populate("contacts.contact", "email")
      .populate("tags", "tagName tagColour")
      .populate("teamMember", "username")
      .sort({ createdAt: -1 });

    res.status(200).json({ accountlist: accounts });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
/**
 * Remove multiple team members from multiple accounts
 */
exports.removeTeamMembersFromAccounts = async (req, res) => {
  const { accounts, teamMembers } = req.body;

  
  try {
    const result = await Account.updateMany(
      { _id: { $in: accounts } },
      { $pull: { teamMember: { $in: teamMembers } } } // removes matching team members
    );

    res.status(200).json({
      message: "Team members removed successfully.",
      matched: result.matchedCount,
      modified: result.modifiedCount,
    });
  } catch (error) {
    console.error("Error removing team members:", error);
    res
      .status(500)
      .json({ message: "Error removing team members", error: error.message });
  }
};

exports.getMultipleAccountsByIds = async (req, res) => {
  try {
    const { ids } = req.body; // Expecting: { "ids": ["id1", "id2", ...] }

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: "Account IDs are required in an array." });
    }

    const accounts = await Account.find({ _id: { $in: ids } }).populate({
      path: "contacts.contact",
      populate: {
        path: "tags",
        select: "tagName tagColour"
      }
    });

    if (!accounts || accounts.length === 0) {
      return res.status(404).json({ message: "No accounts found" });
    }

    res.json(accounts);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

exports.uploadProfilePicture = async (req, res) => {
  try {
    const accountId = req.params.id;

    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    // Stored path e.g. uploads/account-profile/69198a6/1763641155123-avatar.png
    const filePath = req.file.path.replace(/\\/g, "/");

    const updated = await Account.findByIdAndUpdate(
      accountId,
      { profilePicture: filePath },
      { new: true }
    );

    res.json({
      message: "Profile picture uploaded successfully",
      profilePicture: updated.profilePicture,
      account: updated,
    });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get accounts by active status with their contact emails
exports.getAccountNamesWithEmails = async (req, res) => {
  try {
    const { active } = req.query; // ?active=true or ?active=false
    const isActive = active === "true";

    const accounts = await Account.find(
      { active: isActive },
      "_id accountName contacts"
    )
      .populate({
        path: "contacts.contact",
        select: "email",  // only email field
      })
      .lean();

    // Format response
    const result = accounts.map(acc => ({
      _id: acc._id,
      accountName: acc.accountName,
      emails: acc.contacts
        ?.map(c => c?.contact?.email)
        .filter(e => !!e) || []
    }));

    res.status(200).json({ success: true, accountlist: result });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};


const normalizeClientType = (value) => {
  if (!value) return null;

  const v = value.toString().trim().toLowerCase();

  switch (v) {
    case "company":
      return "Company";
    case "individual":
      return "Individual";
 case "other":
      return "Other";

    default:
      return null;
  }
};
const { createAccountFolders } = require("../utils/accountFolderHelper");
exports.createAccountFromCSV = async (req, res) => {
  try {
    const {
      id,
      accountName,
      accountType, // from table
      linkedContacts, // array of names
      tags = [],
      adminUserId,
    } = req.body;

    // ?? Validation
    if (!accountName || !accountType) {
      return res.status(400).json({
        message: "Account Name and Account Type are required",
      });
    }
    const clientType = normalizeClientType(accountType);

    if (!clientType) {
      return res.status(400).json({
        message: `Invalid Account Type: ${accountType}`,
      });
    }
    // ?? Check duplicate account
    const existingAccount = await Account.findOne({ accountName });
    if (existingAccount) {
      return res.status(409).json({
        message: "Account already exists",
      });
    }

    // ?? Find contacts by contactName
    const contactDocs = await ClientContact.find({
      contactName: { $in: linkedContacts.filter(Boolean) },
    });

    // ?? Prepare contacts array (schema-safe)
    const contacts = contactDocs.map((c) => ({
      contact: c._id,
      canLogin: false,
      canNotify: false,
      canEmailSync: false,
    }));

    // ?? Create account
    const account = new Account({
    importId: id, 
      accountName,
      clientType, // ?? mapping
      contacts, // ?? correct schema
      tags,
      adminUserId,
    });

    await account.save();

  // ? IMPORTANT: Add accountId to each contact
    if (contactDocs.length > 0) {
      await ClientContact.updateMany(
        { _id: { $in: contactDocs.map(c => c._id) } },
        { $addToSet: { accountIds: account._id } }
      );
    }
// ?? Create account folders
createAccountFolders(account._id.toString(), adminUserId);
    return res.status(201).json({
      message: "Account created successfully",
      account,
    });
  } catch (error) {
    console.error("Account CSV Import Error:", error);
    return res.status(500).json({
      message: "Error creating account",
      error: error.message,
    });
  }
};

exports.getAccountContactEmails = async (req, res) => {
  try {
    const accountId = req.params.id;

    const account = await Account.findById(accountId)
      .populate({
        path: "contacts.contact",
        select: "email" // only email
      })
      .select("_id contacts"); // only needed fields

    if (!account) {
      return res.status(404).json({ message: "Account not found" });
    }

    // extract emails from populated contacts
    const contactEmails = account.contacts
      .map(c => c.contact?.email)
      .filter(Boolean); // remove null values

    return res.json({
      accountId: account._id,
      emails: contactEmails
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({
      message: "Server error",
      error: error.message
    });
  }
};


