

const Invoice = require("../models/invoiceModel");
const mongoose = require("mongoose");
const Accounts = require("../models/AccountModel"); // Ensure the path is correct
const User = require("../models/userModel"); // Import User if not already imported
const InvoiceTemplate = require("../models/invoiceTemplateModel"); // Import if used
const nodemailer = require("nodemailer");
const PDFDocument = require("pdfkit");
const { PassThrough } = require("stream");
const Contacts = require("../models/contactsModel")
const fs = require("fs");
const puppeteer = require("puppeteer");
const path = require("path");
require('dotenv').config();
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
// const { constants } = require('buffer');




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
//get all Invoice
// const getInvoices = async (req, res) => {
//   try {
//     const invoice = await Invoice.find({}).sort({ createdAt: -1 });
//     res.status(200).json({ message: "Invoices retrieved successfully", invoice });
//   } catch (error) {
//     res.status(500).json({ error: error.message });
//   }
// };

const getInvoices = async (req, res) => {
  try {
    const invoice = await Invoice.find({})
      .sort({ createdAt: -1 })
      .populate('account'); // populates the 'account' field with data from Account collection

    res.status(200).json({ message: "Invoices retrieved successfully", invoice });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getInvoiceSummary = async (req, res) => {
  try {
    const summary = await Invoice.aggregate([
      {
        $group: {
          _id: "$invoiceStatus",
          totalAmount: { $sum: "$summary.total" },
          paidAmount: { $sum: { $ifNull: ["$paidAmount", 0] } },
          balanceDueAmount: { 
            $sum: { 
              $subtract: ["$summary.total", { $ifNull: ["$paidAmount", 0] }] 
            }
          }
        }
      }
    ]);

    res.status(200).json({ message: "Invoice summary retrieved", summary });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getInvoiceCountByStatus = async (req, res) => {
  try {
    const invoiceCounts = await Invoice.aggregate([
      {
        $group: {
          _id: "$invoiceStatus",
          count: { $sum: 1 }
        }
      }
    ]);

    res.status(200).json({ message: "Invoice count retrieved successfully", invoiceCounts });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

//Get a single Invoice
const getInvoice = async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(404).json({ error: "Invalid Invoice ID" });
  }

  try {
    const invoice = await Invoice.findById(id);

    if (!invoice) {
      return res.status(404).json({ error: "No such Invoice" });
    }

    res.status(200).json({ message: "Invoice retrieved successfully", invoice });
  } catch (error) {
    res.status(500).json({ error: error.message });
    console.log(error.message);
  }
};


// Get job count
const getInvoicesCount = async (req, res) => {
  try {
    const invoiceCount = await Invoice.countDocuments(); // Get count of all jobs
    res.status(200).json({ message: "Job count retrieved successfully", count: invoiceCount });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};


//POST a new Invoice
// const createInvoice = async (req, res) => {
//   const { account, invoicenumber, invoicedate, description, invoicetemplate, paymentMethod, teammember, emailinvoicetoclient, reminders, daysuntilnextreminder, numberOfreminder, scheduleinvoice, scheduleinvoicedate, scheduleinvoicetime, payInvoicewithcredits, lineItems, summary, active } = req.body;

//   try {
//     const existingInvoice = await Invoice.findOne({
//       invoicenumber,
//     });

//     if (existingInvoice) {
//       return res.status(201).json({ message: "Invoice already exists" });
//     }
//     const newInvoice = await Invoice.create({
//       account,
//       invoicenumber,
//       invoicedate,
//       description,
//       invoicetemplate,
//       paymentMethod,
//       teammember,
//       emailinvoicetoclient,
//       reminders,
//       daysuntilnextreminder,
//       numberOfreminder,
//       scheduleinvoice,
//       scheduleinvoicedate,
//       scheduleinvoicetime,
//       payInvoicewithcredits,
//       lineItems,
//       summary,
//       active,
//     });

//     return res.status(201).json({ message: "Invoice created successfully", newInvoice });
//   } catch (error) {
//     console.error("Error creating Invoice:", error);
//     return res.status(500).json({ error: "Error creating Invoice", error });
//   }
// };

// sends email
const generateInvoicePDF = (invoice, accountName, description, status = "UNPAID") => {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 40 });
    const stream = new PassThrough();
    const chunks = [];

    doc.pipe(stream);

    stream.on("data", d => chunks.push(d));
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", reject);

    // Brand color
    const primary = "#1F4EAD";
    const lightGray = "#F5F6FA";
    const borderGray = "#DDDDDD";

    // ---------------- HEADER BAR ----------------
    doc.rect(40, 40, 515, 60).fill(primary);

    doc
      .fontSize(22)
      .fillColor("white")
      .text("INVOICE", 50, 58);

    // Status badge
    doc
      .roundedRect(450, 55, 95, 28, 6)
      .fill(status === "PAID" ? "#2ECC71" : "#E74C3C");

    doc
      .fillColor("white")
      .fontSize(12)
      .text(status, 472, 62);

    // ---------------- META INFO ----------------
    doc.fillColor("#000").fontSize(12);

    doc.text(`Invoice No: ${invoice.invoicenumber}`, 50, 120);
    doc.text(`Date: ${new Date(invoice.invoicedate).toLocaleDateString()}`, 50, 140);

    // ---------------- ACCOUNT BLOCK ----------------
    doc
      .roundedRect(40, 170, 515, 85, 8)
      .fill(lightGray);

    doc
      .fillColor("#000")
      .fontSize(13)
      .text("Billed To:", 55, 180);

    doc
      .fontSize(12)
      .text(accountName, 55, 200);

    // ---------------- DESCRIPTION ----------------
    doc.moveDown();
    doc.fillColor("#333").fontSize(12).text("Description:");
    doc.fillColor("#555").text(description || "—");
    doc.moveDown();

    // ---------------- TABLE HEADER ----------------
    const tableTop = 300;

    doc.fillColor("#000");
    doc.rect(40, tableTop, 515, 28).fill("#EFEFEF");

    doc
      .fillColor("#000")
      .fontSize(12)
      .text("Product / Service", 50, tableTop + 8);

    doc.text("Rate", 300, tableTop + 8);
    doc.text("Quantity", 380, tableTop + 8);
    doc.text("Amount", 470, tableTop + 8);

    // ---------------- TABLE ROWS ----------------
    let rowTop = tableTop + 30;

    invoice.lineItems.forEach(item => {
      // row outline
      doc.rect(40, rowTop, 515, 26).stroke(borderGray);

      doc.text(item.productorService || "-", 50, rowTop + 7);
      doc.text(item.rate || 0, 300, rowTop + 7);
      doc.text(item.quantity || 0, 380, rowTop + 7);
      doc.text(item.amount || 0, 470, rowTop + 7);

      rowTop += 26;
    });

    // ---------------- TOTALS BOX ----------------
    const boxY = rowTop + 25;

    doc
      .roundedRect(295, boxY, 260, 110, 8)
      .stroke(borderGray);

    doc.fontSize(12);

    doc.text("Subtotal", 310, boxY + 15);
    doc.text(`$${invoice.summary?.subtotal?.toFixed(2) || "0.00"}`, 450, boxY + 15);

    doc.text("Tax", 310, boxY + 40);
    doc.text(`$${invoice.summary?.taxTotal?.toFixed(2) || "0.00"}`, 450, boxY + 40);

    doc.font("Helvetica-Bold");
    doc.text("TOTAL", 310, boxY + 75);
    doc.text(`$${invoice.summary?.total?.toFixed(2) || "0.00"}`, 450, boxY + 75);
    doc.font("Helvetica");

    // ---------------- FOOTER ----------------
    doc
      .fontSize(10)
      .fillColor("#888")
      .text("Thank you for your business.", 40, 780);

    doc.end();
  });
};
const createInvoice = async (req, res) => {
  const {
      account,invoicenumber, invoicedate, description, invoicetemplate, paymentMethod, teammember, emailinvoicetoclient,
      reminders, daysuntilnextreminder, numberOfreminder, scheduleinvoice, scheduleinvoicedate, scheduleinvoicetime,
      payInvoicewithcredits, lineItems, summary, active,paidAmount,invoiceStatus,balanceDueAmount,invoiceLabel
  } = req.body;
console.log("req.body",req.body)
  try {
 

      // Create a new invoice
      const newInvoice = await Invoice.create({
          account,invoicenumber, invoicedate, description, invoicetemplate, paymentMethod, teammember, emailinvoicetoclient,
          reminders, daysuntilnextreminder, numberOfreminder, scheduleinvoice, scheduleinvoicedate, scheduleinvoicetime,
          payInvoicewithcredits, lineItems, summary, active,paidAmount,invoiceStatus,balanceDueAmount,invoiceLabel
      });

      console.log("newInvoice",newInvoice)

     // const accountinv = await Accounts.findById(account);
const accountinv = await Accounts.findById(account)
  .populate("contacts.contact", "email firstName lastName"); // adjust fields as per clientContact schema

      if (!accountinv) {
          return res.status(404).json({ status: 404, message: "Account not found." });
      }

     console.log("accountinv ",accountinv )

      // Filter valid contacts
    //  const validContacts = accountinv.contacts.filter(contact => contact.emailSync);
    //  if (validContacts.length === 0) {
   // console.log("No contacts with emailSync enabled. Skipping email sending...");
   // return res.status(201).json({
       // message: "Invoice created successfully",
      //  newInvoice
   // });
//}
// Validate and filter contacts that have email sync enabled
//const validContacts = accountinv.contacts.filter(contact => contact.canEmailSync);
const validContacts = accountinv.contacts.filter(contact => contact.canNotify);
console.log("validContacts ",validContacts )
if (validContacts.length === 0) {
  console.log("No contacts with canEmailSync enabled. Skipping email sending...");
  return res.status(201).json({
    message: "Invoice created successfully",
    newInvoice,
  });
}

      const transporter = nodemailer.createTransport({
          host: "smtp.gmail.com",
          port: 587,
          secure: false, // Use STARTTLS
          auth: {
            user: process.env.EMAIL,
            pass: process.env.EMAIL_PASSWORD,
        },
        tls: {
            rejectUnauthorized: false
        },
      });

     
      const replacePlaceholders = (template, data) => {
        return template.replace(/\[([\w\s]+)\]/g, (match, placeholder) => {
            return data[placeholder.trim()] || '';
        });
    };
      const emailPromises = validContacts.map(async (contact) => {
 const contactEmail = contact.contact?.email;
  if (!contactEmail) return;
          const newdescription = replacePlaceholders(description, {
              ACCOUNT_NAME: accountinv.accountName,
             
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

          const printContent = `
          <html>
          <head>
              <style>
                  body {
                      font-family: Arial, sans-serif;
                      padding: 35px;
                  }
                  h1 {
                      color: #333;
                  }
                  p {
                      color: #555;
                  }
                  table {
                      width: 100%;
                      border-collapse: collapse;
                      margin-top: 20px;
                  }
                  th, td {
                      border: 1px solid #ddd;
                      padding: 8px;
                      text-align: left;
                  }
                  th {
                      background-color: #f2f2f2;
                  }
                  .summary-table {
                      width: 50%;
                      margin-left: auto;
                      margin-top: 20px;
                  }
                  .total-row td {
                      font-weight: bold;
                  }
              </style>
          </head>
          <body>
              <h1>Invoice Number #${newInvoice.invoicenumber}</h1>
              <p><strong>Date:</strong> ${new Date(newInvoice.invoicedate).toLocaleDateString()}</p>
              <p><strong>${accountinv.accountName}</strong></p>
              <p><strong>Description:</strong> ${newdescription}</p>
              <table>
                  <thead>
                      <tr>
                          <th>Product/Service</th>
                          <th>Rate</th>
                          <th>Quantity</th>
                          <th>Amount</th>
                      </tr>
                  </thead>
                  <tbody>
                      ${newInvoice.lineItems
                  .map(item => `
                              <tr>
                                  <td>${item.productorService}</td>
                                  <td>$${item.rate}</td>
                                  <td>${item.quantity}</td>
                                  <td>$${item.amount}</td>
                              </tr>
                          `)
                  .join("")}
                  </tbody>
              </table>
              <table class="summary-table">
                  <tr>
                      <td><strong>Subtotal</strong></td>
                      <td>$${newInvoice.summary.subtotal.toFixed(2)}</td>
                  </tr>
                  <tr>
                      <td><strong>Tax</strong></td>
                      <td>$${newInvoice.summary.taxTotal.toFixed(2)}</td>
                  </tr>
                  <tr class="total-row">
                      <td><strong>Total</strong></td>
                      <td>$${newInvoice.summary.total.toFixed(2)}</td>
                  </tr>
              </table>
          </body>
          </html>
      `;

const pdfBuffer = await generateInvoicePDF(
  newInvoice,
  accountinv.accountName,
  newdescription,
newInvoice.invoiceStatus
);

          // Generate PDF with Puppeteer
          // const browser = await puppeteer.launch();
          // const page = await browser.newPage();
          // await page.setContent(printContent, { waitUntil: "networkidle0" });
          // await page.pdf({ path: pdfPath, format: "A4" });
          // await browser.close();

          console.log(`Preparing to send email to: ${contact.email}`);
          const mailOptions = {
              from: process.env.EMAIL, // Sender's email
             // to: contactEmail, // Recipient's email
  to: "nag.venkata@snpsofttech.com", // Recipient's email
              subject: "Invoice Created", // Subject of the email
              text: `Dear ${accountinv.accountName},\n\nYour invoice has been created.\n\nBest regards,`, // Plain text content
              // html: printContent, // HTML content of the email
              attachments: [
  {
    filename: `invoice_${newInvoice.invoicenumber}.pdf`,
    content: pdfBuffer,
    contentType: "application/pdf"
  }
]
         };

          try {
              const result = await transporter.sendMail(mailOptions);
              return result;
          } catch (error) {
              console.error(`Failed to send email to ${contact.email}:`, error.message);
              throw error;
          }
      });

      console.log("Waiting for all emails to complete...");
      await Promise.all(emailPromises);

      console.log("All emails sent successfully.");
      return res.status(201).json({ message: "Invoice created successfully", newInvoice });
  } catch (error) {
      console.error("Error creating Invoice:", error);
      return res.status(500).json({ error: "Error creating Invoice", details: error.message });
  }
};
//delete a Invoice
const deleteInvoice = async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(404).json({ error: "Invalid Invoice ID" });
  }

  try {
    const deletedInvoice = await Invoice.findByIdAndDelete({ _id: id });
    if (!deletedInvoice) {
      return res.status(404).json({ error: "No such Invoice" });
    }
    res.status(200).json({ message: "Invoice deleted successfully", deletedInvoice });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};
const { loadMetadata, saveMetadata } = require("../utils/fileMetadata");
const InvoiceLock = require("../models/InvoiceLock");

//update a new Invoice
//const updateInvoice = async (req, res) => {
  //const { id } = req.params;

  //if (!mongoose.Types.ObjectId.isValid(id)) {
  //  return res.status(404).json({ error: "Invalid Invoice ID" });
  //}

 // try {
   // const updatedInvoice = await Invoice.findOneAndUpdate({ _id: id }, { ...req.body }, { new: true });

   // if (!updatedInvoice) {
     // return res.status(404).json({ error: "No such Invoice" });
  //  }

   // res.status(200).json({ message: "Invoice Updated successfully", updatedInvoice });
 // } catch (error) {
   // return res.status(500).json({ error: error.message });
 // }
//};

const updateInvoice = async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(404).json({ error: "Invalid Invoice ID" });
  }

  try {
    const updatedInvoice = await Invoice.findOneAndUpdate(
      { _id: id },
      { ...req.body },
      { new: true }
    );

    if (!updatedInvoice) {
      return res.status(404).json({ error: "No such Invoice" });
    }

    /** ----------------------------------------------
     *  When invoice is PAID -> Remove invoiceLock
     *  from DB + from metadata file
     * ---------------------------------------------- */

console.log("updatedInvoice",updatedInvoice)
    if (updatedInvoice.invoiceStatus === "Paid") {
      const locks = await InvoiceLock.find({ invoiceId: id });

      for (const lock of locks) {
        const result = loadMetadata(lock.documentPath);

        if (result) {
          const { meta, metaPath } = result;

          // Remove the invoiceId from metadata.invoiceLock array
          meta.invoiceLock = (meta.invoiceLock || []).filter(
            (invId) => invId.toString() !== id.toString()
          );
// Set status after update
if (!meta.invoiceLock.length) {
  meta.lockInvoiceStatus = "";   // No invoices left ? mark completed
} else {
  meta.lockInvoiceStatus = "pendingpayment";     // Still locked with other invoices
}
          // Save updated metadata file
          saveMetadata(metaPath, meta);
// Log updated metadata to console
console.log("?? Metadata updated:", {
  documentPath: lock.documentPath,
  metaPath,
  updatedMeta: meta
});
        }

        // Delete invoiceLock record from DB
        await InvoiceLock.deleteOne({ _id: lock._id });
      }
    }

    return res.status(200).json({
      message: "Invoice Updated successfully",
      updatedInvoice,
    });
  } catch (error) {
    console.error("Error updating invoice:", error);
    return res.status(500).json({ error: error.message });
  }
};
// Update invoice by invoiceStatus
const updateInvoiceByStatus = async (req, res) => {
  const { invoicenumber } = req.params;
  const { invoiceStatus } = req.body;

  if (!invoiceStatus) {
    return res.status(400).json({ error: "Invoice status is required." });
  }

  try {
    const updatedInvoice = await Invoice.findOneAndUpdate(
      { invoicenumber },
      { invoiceStatus },
      { new: true }
    );

    if (!updatedInvoice) {
      return res.status(404).json({ error: "No such Invoice" });
    }

    res.status(200).json({ message: "Invoice status updated successfully", updatedInvoice });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

//Get a single InvoiceList List
const getInvoiceList = async (req, res) => {
  const invoiceList = [];
  try {
    const invoice = await Invoice.find().populate({ path: "account", model: "clientAccount" }).populate({ path: "teammember", model: "User" });

    const account = invoice.account.map(accountname);
    const Assignee = invoice.teammember.map(teammember);

    invoiceList.push({
      clientname: account.accountname,
      clientid: account._id,
      invoice: invoice.invoicenumber,
      status: "",
      assigneename: Assignee.username,
      assigneeid: Assignee._id,
      posted: "",
      amount: invoice.amount,
      paid: "",
      description: invoice.description,
    });

    res.status(200).json({ message: "Invoice retrieved successfully", invoiceList });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

//Get a single InvoiceList List
const getInvoiceListbyid = async (req, res) => {
  const { id } = req.params;

  try {
    const invoice = await Invoice.findById(id)
      .populate({ path: "account", model: "clientAccount" }) // Ensure model name matches exactly
      .populate({ path: "invoicetemplate", model: "InvoiceTemplate" })
      .populate({ path: "teammember", model: "User" });

    res.status(200).json({ message: "Invoice retrieved successfully", invoice });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Get a single InvoiceList by Account ID

//const getInvoiceListbyAccountid = async (req, res) => {
 // const { id } = req.params; // Destructuring the account ID

 // try {
     // const invoice = await Invoice.find({ account: id }).sort({ createdAt: -1 }).populate('account'); // Fetch invoices for the account

     // if (!invoice || invoice.length === 0) {
     //     return res.status(404).json({ message: "No invoices found for this account." });
      //}

     // // Fetch additional data for placeholders
    //  const account = await Accounts.findById(id).populate("contacts");
 
     // const validContact = account.contacts.filter(contact => contact.emailSync);

     // const currentDate = new Date();

     // // Define placeholder values
     // const placeholderValues = {
     //     ACCOUNT_NAME: account?.accountName || '',
      //    FIRST_NAME: validContact[0]?.firstName || '',
       //   MIDDLE_NAME: validContact[0]?.middleName || '',
       //   LAST_NAME: validContact[0]?.lastName || '',
       //   CONTACT_NAME: validContact[0]?.contactName || '',
        //  COMPANY_NAME: validContact[0]?.companyName || '',
        //  COUNTRY: validContact[0]?.country || '',
        //  STREET_ADDRESS: validContact[0]?.streetAddress || '',
       //   STATEPROVINCE: validContact[0]?.state || '',
        //  PHONE_NUMBER: validContact[0]?.phoneNumbers || '',
         // ZIPPOSTALCODE: validContact[0]?.postalCode || '',
       //   CITY: validContact[0]?.city || '',
        //  CURRENT_DAY_FULL_DATE: currentDate.toLocaleDateString(),
        //  CURRENT_DAY_NUMBER: currentDate.getDate(),
        //  CURRENT_DAY_NAME: currentDate.toLocaleString('default', { weekday: 'long' }),
        //  CURRENT_MONTH_NUMBER: currentDate.getMonth() + 1,
        //  CURRENT_MONTH_NAME: currentDate.toLocaleString('default', { month: 'long' }),
       //   CURRENT_YEAR: currentDate.getFullYear(),
        //  // Add other dynamic placeholders as required
     // };

     // // Function to replace placeholders in text
    //  const replacePlaceholders = (template, data) => {
          //return template.replace(/\[([\w\s]+)\]/g, (match, placeholder) => {
            //  return data[placeholder.trim()] || '';
        //  });
    //  };

   //   // Update each invoice's description with placeholders replaced
     // const updatedInvoices = invoice.map((inv) => {
         // const updatedDescription = replacePlaceholders(inv.description || '', placeholderValues);
        //  return {
             // ...inv.toObject(),
            //  description: updatedDescription, // Replace description with the updated version
        //  };
     // });

     // res.status(200).json({
          //message: "Invoices retrieved successfully",
         // invoice: updatedInvoices,
     // });

 // } catch (error) {
     // res.status(500).json({ error: error.message });
 // }
//};

const getInvoiceListbyAccountid = async (req, res) => {
  const { id } = req.params; 

  try {
    // Convert to array of IDs
    const accountIdsArray = id.split(",");

    // Fetch invoices for those accounts
    const invoices = await Invoice.find({ account: { $in: accountIdsArray } })
      .sort({ createdAt: -1 })
      .populate("account");

    if (!invoices || invoices.length === 0) {
      return res.status(404).json({ message: "No invoices found for these accounts." });
    }

    // Fetch all accounts with their contacts
    const accounts = await Accounts.find({ _id: { $in: accountIdsArray } }).populate("contacts");

    const currentDate = new Date();

    // Build placeholder values for each account separately
    const updatedInvoices = invoices.map((inv) => {
      const account = accounts.find(acc => acc._id.toString() === inv.account._id.toString());
        const placeholderValues = {
        ACCOUNT_NAME: account?.accountName || '',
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

      const replacePlaceholders = (template, data) => {
        return template.replace(/\[([\w\s]+)\]/g, (match, placeholder) => {
          return data[placeholder.trim()] || '';
        });
      };

      const updatedDescription = replacePlaceholders(inv.description || '', placeholderValues);

      return {
        ...inv.toObject(),
        description: updatedDescription,
      };
    });

    res.status(200).json({
      message: "Invoices retrieved successfully",
      invoice: updatedInvoices,
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getInvoiceforPrint = async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(404).json({ error: "Invalid Invoice ID" });
  }

  try {
    // 1. Fetch invoice and populate account directly
    const invoice = await Invoice.findById(id).populate("account");

    if (!invoice) {
      return res.status(404).json({ error: "No such Invoice" });
    }

    // 2. Validate account
    const account = invoice.account;

    if (!account) {
      return res.status(404).json({ error: "No such Account linked with Invoice" });
    }

    // 3. Prepare date placeholders
    const currentDate = new Date();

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

    // 4. Robust placeholder replacement
    const replacePlaceholders = (template, data) => {
      return template.replace(/\[([^\]]+)\]/g, (match, placeholder) => {
        const key = placeholder.trim().replace(/\s+/g, "_").toUpperCase();
        return data[key] || "";
      });
    };

    // 5. Replace placeholders
    invoice.description = replacePlaceholders(invoice.description || "", placeholderValues);
console.log("invoice print",invoice)
    // 6. Return response
    res.status(200).json({
      message: "Invoice retrieved successfully",
      invoice,
    });

  } catch (error) {
    console.log(error.message);
    res.status(500).json({ error: error.message });
  }
};

const deleteInvoicesByAccountId = async (req, res) => {
  const { id } = req.params;

  try {
    const deleteResult = await Invoice.deleteMany({ account: id });

    if (deleteResult.deletedCount === 0) {
      return res.status(404).json({ message: "No invoices found for this account." });
    }

    res.status(200).json({
      message: "Invoices deleted successfully",
      deletedCount: deleteResult.deletedCount,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
const getPendingInvoicesByAccountId = async (req, res) => {
  const { id } = req.params; // Account ID from params

  try {
    // Fetch only pending invoices for the given account ID
    const invoices = await Invoice.find({ account: id, invoiceStatus: "Pending" }).sort({ createdAt: -1 }).populate('account');

    if (!invoices || invoices.length === 0) {
      return res.status(404).json({ message: "No pending invoices found for this account." });
    }

    // Fetch account and related contacts
    const account = await Accounts.findById(id).populate("contacts");
   
    const currentDate = new Date();

    // Placeholder values
    const placeholderValues = {
      ACCOUNT_NAME: account?.accountName || '',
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

    // Function to replace placeholders
    const replacePlaceholders = (template, data) => {
      return template.replace(/\[([\w\s]+)\]/g, (match, placeholder) => {
        return data[placeholder.trim()] || '';
      });
    };

    // Replace placeholders in invoice descriptions
    const updatedInvoices = invoices.map((inv) => {
      const updatedDescription = replacePlaceholders(inv.description || '', placeholderValues);
      return {
        ...inv.toObject(),
        description: updatedDescription,
      };
    });

    res.status(200).json({
      message: "Pending invoices retrieved successfully",
      invoice: updatedInvoices,
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
const getNextInvoiceNumber= async (req, res) => {

 try {
    // Find the highest invoice number currently in the database
    const lastInvoice = await Invoice.findOne().sort({ invoicenumber: -1 });
    
    console.log('Last invoice found:', lastInvoice ? lastInvoice.invoicenumber : 'No invoices found');
    
    let nextNumber = 1;
    if (lastInvoice && lastInvoice.invoicenumber) {
      nextNumber = lastInvoice.invoicenumber + 1;
    }
    
    console.log('Next invoice number will be:', nextNumber);
    
    res.json({ 
      nextInvoiceNumber: nextNumber,
      lastInvoiceNumber: lastInvoice ? lastInvoice.invoicenumber : 0
    });
  } catch (error) {
    console.error('Error fetching next invoice number:', error);
    res.status(500).json({ message: 'Error fetching next invoice number', error: error.message });
  }
}
const cron = require('node-cron');

// Email transporter configuration
const transporter = nodemailer.createTransport({
    service: 'gmail', // or your email service
    auth: {
        user: process.env.EMAIL,
        pass: process.env.EMAIL_PASSWORD
    }
});
// Verify email connection
transporter.verify()
    .then(() => console.log('? Email service ready'))
    .catch(err => console.error('? Email setup failed:', err));
// Function to get all overdue invoices
// Function to get all overdue invoices
const getAllOverdueInvoices = async () => {
  try {
    const invoices = await Invoice.find({ invoiceStatus: "Overdue" })
      .sort({ createdAt: -1 })
      .populate({
        path: "account",
        populate: [
          { path: "contacts" },
          { path: "adminUserId" }, // populate admin
        ],
      });

    if (!invoices || invoices.length === 0) return [];

    return invoices.map(inv => ({
      _id: inv._id,
      invoicenumber: inv.invoicenumber,
      total: inv.summary?.total || 0,
      accountName: inv.account?.accountName || "",
      accountId: inv.account?._id || "",
      adminUserId: inv.account?.adminUserId || null,
    }));
  } catch (err) {
    console.error("Error fetching overdue invoices:", err);
    return [];
  }
};

// Send email for a single account
const sendOverdueEmail = async (adminEmail, accountId, invoiceList,accountName) => {
  try {
     // Build HTML table for invoices
 const invoiceRows = invoiceList
  .map(
    inv => `
      <div style="
        display:flex;
        align-items:center;
        gap:12px;
        margin-bottom:10px;
        font-size:14px;
        font-family:Arial, sans-serif;
      ">
        
        <!-- Invoice link -->
        <span style="
          color:#2563eb;
          font-weight:500;
          cursor:pointer;
        ">
          Invoice #${inv.invoicenumber}
        </span>

        <!-- Amount -->
        <span style="
          font-weight:600;
          color:#111827;
        ">
          $${inv.total.toLocaleString()}
        </span>

       
      </div>
    `
  )
  .join("");
  const htmlContent = `
      <p>Hello,</p>
      <p>The following invoices for your account <strong>${accountName}</strong> are overdue:</p>
                     ${invoiceRows}
                  <p>Thanks.</p>
    `;
    const mailOptions = {
      from: process.env.EMAIL,
      to: adminEmail,
      subject: `#${accountId} Overdue Invoices for Account ${accountName}`,
     // text: htmlContent,
 text: `The following invoices for ${accountName} are overdue. Please check your account.`,
      html: htmlContent,
    };

    await transporter.sendMail(mailOptions);
    console.log(`? Email sent to ${adminEmail} for Account ID: ${accountId}`);
  } catch (err) {
    console.error(`? Failed to send email to ${adminEmail}:`, err);
  }
};

// Cron job at 9:00 AM IST
cron.schedule(
  "00 09 * * *",
  async () => {
    console.log("? Running overdue invoice cron at 1:30 PM IST");

    const overdueInvoices = await getAllOverdueInvoices();

    if (!overdueInvoices.length) return console.log("? No overdue invoices");

    // Group invoices by account ID
    const accountInvoiceMap = {};

    overdueInvoices.forEach(inv => {
      const admin = inv.adminUserId;
      if (!admin || !admin.emailSyncEmail) return; // skip if no sync email

      const accountId = inv.accountId.toString();

      if (!accountInvoiceMap[accountId]) {
        accountInvoiceMap[accountId] = {
          adminEmail: admin.emailSyncEmail,
          invoices: [],
        };
      }
      accountInvoiceMap[accountId].invoices.push(inv);
    });

    // Send one email per account
    for (const [accountId, { adminEmail, invoices }] of Object.entries(accountInvoiceMap)) {
 const accountName = invoices[0].accountName;
      await sendOverdueEmail(adminEmail, accountId, invoices,accountName);
    }
  },
  { timezone: "Asia/Kolkata" }
);
module.exports = {
  getInvoiceCountByStatus,
  getInvoiceSummary,
  createInvoice,
  getInvoices,
  getInvoice,
  getInvoicesCount,
  deleteInvoice,
  updateInvoice,
  updateInvoiceByStatus,
  getInvoiceList,
  getInvoiceListbyid,
  getInvoiceListbyAccountid,
  getInvoiceforPrint,
  deleteInvoicesByAccountId,getPendingInvoicesByAccountId,getNextInvoiceNumber
};
