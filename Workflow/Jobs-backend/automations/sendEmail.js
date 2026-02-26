const nodemailer = require("nodemailer");
const Account = require("../Models/AccountModel");
const EmailTemplate = require("../Models/emailTemplateModel");

// Helper function to replace placeholders
const replacePlaceholders = (template, data) => {
  return template.replace(/\[([\w\s]+)\]/g, (match, placeholder) => {
    return data[placeholder.trim()] || "";
  });
};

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

module.exports = async (accountId, templateId) => {
  if (!templateId || !accountId) {
    throw new Error("Please provide email template ID and account ID.");
  }

  // Fetch account and contacts
  const account = await Account.findById(accountId).populate("contacts.contact");
  if (!account) {
    throw new Error("Account not found.");
  }

  // Fetch email template
  const emailTemplate = await EmailTemplate.findById(templateId);
  if (!emailTemplate || !emailTemplate.emailsubject || !emailTemplate.emailbody) {
    throw new Error("Email template is missing subject or body.");
  }

  const { emailsubject, emailbody } = emailTemplate;

  // Filter valid contacts
  const validContacts = account.contacts.filter(
    (c) => c.canNotify && c.contact?.email
  );
const contactsWithoutEmail = account.contacts.filter(
  (c) =>  !c.contact?.email
);


// ---------- ADMIN ALERT IF CONTACT EMAIL MISSING ----------
if (contactsWithoutEmail.length > 0) {
  const adminTransporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL,
      pass: process.env.EMAIL_PASSWORD,
    },
    tls: { rejectUnauthorized: false },
  });

  const adminMailBody = `
    <p><strong>The following accounts have no contacts with email:</strong></p>
    <ul>
      <li>${account.accountName}</li>
    </ul>
    <p><strong>Template Used:</strong> ${emailTemplate.emailsubject}</p>
  `;

  await adminTransporter.sendMail({
    from: process.env.EMAIL,
    to: "silpa@snptaxandfinancials.com", // ?? add in env
    subject: "#Missing Contact Email Alert",
    html: adminMailBody,
  });
}

 // if (validContacts.length === 0) {
 //   throw new Error("No contacts with notifications enabled.");
 // }

  // Email transporter
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL,
      pass: process.env.EMAIL_PASSWORD,
    },
    tls: { rejectUnauthorized: false },
  });

  // ---------- DATE CALCULATIONS ----------
  const currentDate = new Date();

  const lastDay = new Date(currentDate);
  lastDay.setDate(lastDay.getDate() - 1);

  const nextDay = new Date(currentDate);
  nextDay.setDate(nextDay.getDate() + 1);

  const lastMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
  const nextMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1);

  const lastYearDate = new Date(currentDate.getFullYear() - 1, currentDate.getMonth(), 1);
  const nextYearDate = new Date(currentDate.getFullYear() + 1, currentDate.getMonth(), 1);

  const dateContext = {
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

  // ---------- SEND EMAILS ----------
  for (const c of validContacts) {
    const contact = c.contact;

    const mailBody = replacePlaceholders(emailbody, {
      ACCOUNT_NAME: account.accountName,
      ...dateContext,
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
      ...dateContext,
    });

    await transporter.sendMail({
      from: process.env.EMAIL,
      // to: contact.email,
      to: "nag.venkata@snpsofttech.com", // testing
      subject: mailSubject,
      html: mailBody,
    });
  }




  return { success: true };
};
