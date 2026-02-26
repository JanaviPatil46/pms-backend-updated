const OrganizerTemplate = require("../Models/organizerTempModel");
const OrganizerAccountWise = require("../Models/organizerAccountwiseModel");
const Accounts = require("../Models/AccountModel");
const nodemailer = require("nodemailer");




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



module.exports = async (accountId, templateId) => {
  try {
    console.log("?? Creating Organizer");

    // 1?? Fetch template
    const template = await OrganizerTemplate.findById(templateId).lean();
    if (!template) throw new Error("Organizer template not found");

    // 2?? Create organizer
    const organizer = await OrganizerAccountWise.create({
      accountid: accountId,
      organizertemplateid: template._id,
      organizerName: template.organizerName,
      reminders: template.reminders,
      noofreminders: template.noofreminders,
      daysuntilnextreminder: template.daysuntilnextreminder,
      fileUploadPath: template.fileUploadPath,
      sections: template.sections,
      active: true,
      issealed: false,
      issubmited: false,
      status: "Pending",
    });

    // 3?? Fetch account + contacts
    const account = await Accounts.findById(accountId)
      .populate("contacts.contact", "email firstName lastName");

    if (!account) return organizer;

    /* ===============================
       ?? Placeholder replacement
    =============================== */

    const now = new Date();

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
      NEXT_YEAR: nextYear
    };

    const finalOrganizerName = replacePlaceholders(
      template.organizerName,
      placeholderData
    );

    const organizerLink = `https://snptaxes.com/client/client/login`;

    /* ===============================
       ?? Email setup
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

    const missingEmailAccounts = [];

const contactsWithMissingEmail = account.contacts.filter(
  (c) => !c.contact?.email
);
    const validContacts = account.contacts.filter(
      (c) => c.canNotify && c.contact?.email
    );

    /* ===============================
       ?? Send organizer emails
    =============================== */

    if (validContacts.length > 0) {
      await Promise.allSettled(
        validContacts.map(async (c) => {
          const contact = c.contact;

          if (!contact?.email) {
            missingEmailAccounts.push(account.accountName);
            return;
          }

          const emailHtml = replacePlaceholders(
            `
              <p>Hello [ACCOUNT_NAME],</p>
              <p>Your organizer has been created:</p>
              <p><b>[ORGANIZER_NAME]</b></p>
              <p>Access it below:</p>
              <a href="[ORGANIZER_LINK]">View Organizer</a>
            `,
            {
              ...placeholderData,
              ORGANIZER_NAME: finalOrganizerName,
              ORGANIZER_LINK: organizerLink,
            }
          );

          return transporter.sendMail({
            from: process.env.EMAIL,
            // to: contact.email,
            to: "nag.venkata@snpsofttech.com", // testing
            subject: replacePlaceholders(
              "New Organizer: [ORGANIZER_NAME]",
              { ORGANIZER_NAME: finalOrganizerName }
            ),
            html: emailHtml,
          });
        })
      );
    }

    /* ===============================
       ?? Admin alert if email missing
    =============================== */

    if (contactsWithMissingEmail.length > 0) {
      await transporter.sendMail({
        from: process.env.EMAIL,
        to: "silpa@snptaxandfinancials.com",
        subject: "#Organizer created – missing contact email",
        html: `
        <p>An organizer was created, but some contacts are missing email addresses.</p>
      <p><b>Account:</b> ${account.accountName}</p>
      <p><b>Missing email count:</b> ${contactsWithMissingEmail.length}</p>        `,
      });
    }

    return organizer;

  } catch (err) {
    console.error("? Organizer creation failed:", err);
    throw err;
  }
};
