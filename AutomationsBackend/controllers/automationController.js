
require('dotenv').config();
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
const Account = require('../models/AccountModel.js');
const Contacts = require('../models/contactsModel.js');
const EmailTemplate = require('../models/emailTemplateModel.js')
const InvoiceTemplate = require('../models/invoiceTemplateModel.js')
const nodemailer = require("nodemailer");
exports.AutomationsMails = async (req, res) => {
  try {
    const { automationType, templateId, accountId } = req.body;

    // Log the incoming data for debugging
    console.log("Automation Type:", automationType);
    console.log("Template ID:", templateId);
    console.log("Account ID:", accountId);

    // Use a switch statement to handle different automation types
    switch (automationType) {
      case "Send Email":
        
      
      
      // Validate inputs
        if (!templateId || !accountId) {
          return res.status(400).json({ status: 400, message: "Please provide email template ID and account ID." });
        }

        // Fetch account and contacts
        const account = await Account.findById(accountId).populate("contacts.contact");
        if (!account) {
          return res.status(404).json({ status: 404, message: "Account not found." });
        }

        // Fetch the email template
        const emailTemplate = await EmailTemplate.findById(templateId);
        //console.log(emailTemplate)
        if (!emailTemplate) {

          return res.status(404).json({ status: 404, message: "Email template not found." });
        }

              // Validate email template content
        const { emailsubject, emailbody } = emailTemplate;
        //console.log(emailbody)
        if (!emailTemplate || !emailTemplate.emailsubject || !emailTemplate.emailbody) {
          return res.status(400).json({ status: 400, message: "Email template is missing subject or body." });
        }

        // Helper function to replace placeholders
        const replacePlaceholders = (template, data) => {
          return template.replace(/\[([\w\s]+)\]/g, (match, placeholder) => {
            return data[placeholder.trim()] || ""; // Replace with data or empty string
          });
        };

        // Filter valid contacts
    // ? FILTER CONTACTS: canNotify + email
  const validContacts = account.contacts.filter(
    (c) => c.canNotify && c.contact?.email
  );

  if (validContacts.length === 0) {
    return res.status(400).json({
      status: 400,
      message: "No contacts with notifications enabled.",
    });
  }
console.log("validatecontacts",validContacts)
        // Email sending logic
        const transporter = nodemailer.createTransport({
          service: "gmail",
          auth: {
            user: process.env.EMAIL,
            pass: process.env.EMAIL_PASSWORD,
          },
          tls: {
            rejectUnauthorized: false // Only for development
          },
        });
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
       for (const c of validContacts) {
  const contact= c.contact; // shortcut to populated contact info

  //if (!contact?.email) continue; // skip if no email
          try {
            // Generate email body and subject
            const mailBody = replacePlaceholders(emailbody, {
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

            const mailSubject = replacePlaceholders(emailsubject, {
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
            });

            const mailOptions = {
              from: process.env.EMAIL,
             // to: contact.email,
to:"nag.venkata@snpsofttech.com",
              subject: mailSubject,
              html: mailBody,
            };

            await transporter.sendMail(mailOptions);
            console.log(`Email sent to ${contact.email}`);
          } catch (error) {
            console.error(`Failed to send email to ${contact.email}:`, error.message);
          }
        }

        return res.status(200).json({ status: 200, message: "Emails sent successfully." });
      // break;

     
        case "Send Invoice":

         
          // Validate inputs
          if (!templateId || !accountId) {
              return res.status(400).json({ status: 400, message: "Please provide email template ID and account ID." });
          }

          // Fetch account and contacts
          const sendinvoicemailaccount = await Account.findById(accountId).populate("contacts");
          if (!sendinvoicemailaccount) {
              return res.status(404).json({ status: 404, message: "Account not found." });
          }

          // Fetch the email template
          const invoiceTemplate = await InvoiceTemplate.findById(templateId);
          console.log(invoiceTemplate)
          if (!invoiceTemplate) {
              return res.status(404).json({ status: 404, message: "Invoice template not found." });
          }

          // Filter valid contacts
          const invoiceTemplatevalidContacts = sendinvoicemailaccount.contacts.filter(contact => contact.emailSync);
          if (invoiceTemplatevalidContacts.length === 0) {
              return res.status(400).json({ status: 400, message: "No contacts with emailSync enabled." });
          }

          // Email sending logic
          const invoiceTemplatetransporter = nodemailer.createTransport({
              service: "gmail",
              auth: {
                  user: process.env.EMAIL,
                  pass: process.env.EMAIL_PASSWORD,
              },
              tls: {
                  rejectUnauthorized: false // Only for development
              },
          });

          for (const contact of invoiceTemplatevalidContacts) {
              try {
                  const mailOptions = {
                      from: process.env.EMAIL_USER,
                      to: contact.email,
                      subject: "Invoice Created",
                      html: `Invoice Created Successfully for Client ${sendinvoicemailaccount.accountName} `,
                  };

                  await invoiceTemplatetransporter.sendMail(mailOptions);
                  console.log(`Email sent to ${contact.email}`);
              } catch (error) {
                  console.error(`Failed to send email to ${contact.email}:`, error.message);
              }
          }

          return res.status(200).json({ status: 200, message: "Emails sent successfully." });
          // Add invoice logic here
          

      case "Send Proposal/Els":
     
        console.log("Executing proposal or El logic...");
        // Add proposal/El logic here
        break;

      case "Create Organizer":
        console.log("Executing organizer creation logic...");
        // Add organizer creation logic here
        break;

        case "Update account tags":
        console.log("Executing update account tags  logic...");
        // Add organizer creation logic here
        break;
        

        case "Create Task":
          console.log("Executing  Create Task  logic...");
          // Add organizer creation logic here
          break;

          case "Send message":
            console.log("Executing  Create Task  logic...");
            // Add organizer creation logic here
            break;
      default:
        console.log("Unknown automation type.");
        return res.status(400).json({ message: "Invalid automation type" });
    }

    // Send a success response for demonstration
    res.status(200).json({ message: `Automation '${automationType}' executed successfully.` });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

