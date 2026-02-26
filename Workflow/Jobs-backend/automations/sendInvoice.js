const InvoiceTemplate = require("../Models/invoiceTemplateModel");
const AccountInvoice = require("../Models/invoiceModel");
const Accounts = require("../Models/AccountModel");
const nodemailer = require("nodemailer");
const PDFDocument = require("pdfkit");
const { PassThrough } = require("stream");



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


module.exports = async (accountId, invoiceId) => {
  try {
    console.log("?? Creating Invoice Email for",accountId);

    /* ------------------ FETCH INVOICE ------------------ */
    const invoiceTemplate = await InvoiceTemplate.findById(invoiceId).lean();
    if (!invoiceTemplate ) throw new Error("Invoice not found");

    /* ------------------ FETCH ACCOUNT ------------------ */
    const account = await Accounts.findById(accountId)
      .populate("contacts.contact", "email firstName lastName");

   if (!account) throw new Error("Account not found");

console.log("account data",account )
    /* ===============================
       ?? PLACEHOLDER REPLACEMENT
    =============================== */

    const replacePlaceholders = (text, data) => {
      if (!text) return "";
      return text.replace(/\[([\w\s]+)\]/g, (_, key) => {
        return data[key.trim()] ?? "";
      });
    };

    const placeholderData = {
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
      NEXT_YEAR: nextYear,
    };

/* ---------------- CREATE INVOICE ---------------- */

const finalInvoiceDescription = replacePlaceholders(
  invoiceTemplate.description,
  placeholderData
);

const invoice = await AccountInvoice.create({
  account: accountId,

  invoicetemplate: invoiceTemplate._id,

  invoiceLabel: invoiceTemplate.invoiceLabel || "Invoice",

  invoicedate: invoiceTemplate.invoicedate || new Date(),

  description: finalInvoiceDescription, // ? replaced

  paymentMethod: invoiceTemplate.paymentMethod,

  teammember: invoiceTemplate.teammember,

  payInvoicewithcredits: invoiceTemplate.payInvoicewithcredits ?? false,

  emailinvoicetoclient: invoiceTemplate.emailinvoicetoclient ?? false,

  reminders: invoiceTemplate.reminders ?? false,
  daysuntilnextreminder: invoiceTemplate.daysuntilnextreminder,
  numberOfreminder: invoiceTemplate.numberOfreminder,

  scheduleinvoice: invoiceTemplate.scheduleinvoice ?? false,
  scheduleinvoicedate: invoiceTemplate.scheduleinvoicedate,
  scheduleinvoicetime: invoiceTemplate.scheduleinvoicetime,

  lineItems: invoiceTemplate.lineItems || [],

  summary:invoiceTemplate.summary,

  invoiceStatus: "Pending",
  paidAmount: 0,
  balanceDueAmount: invoiceTemplate.summary?.total,
});

    /* ===============================
       ?? GENERATE INVOICE PDF
    =============================== */

    const pdfBuffer = await generateInvoicePDF(
      invoice,
      account.accountName,
      replacePlaceholders(invoice.description, placeholderData),
      invoice.invoiceStatus
    );

    /* ===============================
       ?? EMAIL SETUP
    =============================== */

    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      auth: {
        user: process.env.EMAIL,
        pass: process.env.EMAIL_PASSWORD,
      },
      tls: { rejectUnauthorized: false },
    });

    const contactsWithMissingEmail = account.contacts.filter(
      (c) =>  !c.contact?.email
    );
console.log("contactsWithMissingEmail ",contactsWithMissingEmail )
    const validContacts = account.contacts.filter(
      (c) => c.canNotify && c.contact?.email
    );

    /* ===============================
       ?? SEND INVOICE EMAILS
    =============================== */

    if (validContacts.length > 0) {
      await Promise.allSettled(
        validContacts.map((c) => {
          const emailHtml = replacePlaceholders(
            `
              <p>Hello [ACCOUNT_NAME],</p>
              <p>Your invoice <b>#${invoice.invoicenumber}</b> has been created.</p>
              <p>Please find the invoice attached.</p>
            `,
            placeholderData
          );

          return transporter.sendMail({
            from: process.env.EMAIL,
            // to: c.contact.email,
            to: "nag.venkata@snpsofttech.com", // testing
            subject: replacePlaceholders(
              "Invoice Created – [INVOICE_NUMBER]",
              placeholderData
            ),
            html: emailHtml,
            attachments: [
              {
                filename: `invoice_${invoice.invoicenumber}.pdf`,
                content: pdfBuffer,
                contentType: "application/pdf",
              },
            ],
          });
        })
      );
    }

    /* ===============================
       ?? ADMIN ALERT IF EMAIL MISSING
    =============================== */

    if (contactsWithMissingEmail.length > 0) {
 console.log("?? Sending admin alert for missing contact emails");
      await transporter.sendMail({
        from: process.env.EMAIL,
        to: "silpa@snptaxandfinancials.com",
        subject: "#Invoice created – missing contact email",
        html: `
          <p>An invoice was created, but some contacts are missing email addresses.</p>
          <p><b>Account:</b> ${account.accountName}</p>
          <p><b>Invoice #:</b> ${invoice.invoicenumber}</p>
          <p><b>Missing email count:</b> ${contactsWithMissingEmail.length}</p>
        `,
      });
    }

    return invoice;

  } catch (err) {
    console.error("? Invoice email failed:", err);
    throw err;
  }
};