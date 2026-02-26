const ProposalTemplate = require("../Models/StepperForm").default;

const AccountStepperForm = require("../Models/AccountStepperForm").default;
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
    console.log("?? Creating Proposal (AccountStepperForm)");
 console.log("?? Creating Proposal (AccountStepperForm)",templateId);

    /* ---------------- TEMPLATE ---------------- */
    const template = await ProposalTemplate.findById(templateId).lean();
    if (!template) throw new Error("Proposal template not found");

    /* ---------------- ACCOUNT ---------------- */
    const account = await Accounts.findById(accountId)
      .populate("contacts.contact", "email firstName lastName")
      .lean();

    if (!account) throw new Error("Account not found");

    /* ---------------- PLACEHOLDERS ---------------- */
    const replacePlaceholders = (text, data) => {
      if (!text) return "";
      return text.replace(/\[([\w\s]+)\]/g, (_, key) => data[key.trim()] ?? "");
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

    const finalProposalName = replacePlaceholders(
      template.general?.proposalName,
      placeholderData
    );

    /* ---------------- CREATE PROPOSAL ---------------- */
    const proposal = await AccountStepperForm.create({
      general: {
        ...template.general,
        proposalTemp: template._id,
        account: [accountId],
        proposalName: finalProposalName, // ? replaced
      },
      introduction: template.introduction || {},
      terms: template.terms || {},
      services: template.services || {},
      payments: template.payments || {},
      status: "Pending",
      active: true,
    });

    /* ---------------- EMAIL SETUP ---------------- */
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

    const organizerLink = "https://snptaxes.com/client/client/login";

    /* ---------------- CONTACT SPLIT (IMPORTANT) ---------------- */
    const validContacts = account.contacts.filter(
      (c) => c.canNotify && c.contact?.email
    );

    const contactsWithMissingEmail = account.contacts.filter(
      (c) => c.canNotify && !c.contact?.email
    );

    /* ---------------- SEND PROPOSAL MAIL ---------------- */
    if (validContacts.length > 0) {
      await Promise.allSettled(
        validContacts.map((c) =>
          transporter.sendMail({
            from: process.env.EMAIL,
            // to: c.contact.email,
            to: "nag.venkata@snpsofttech.com", // testing
            subject: `Review & Sign Proposal: ${finalProposalName}`,
            html: `
              <p>Hello ${account.accountName},</p>
              <p><b>${finalProposalName}</b></p>
              <p>A proposal has been created for you.</p>
              <a href="${organizerLink}"
                 style="padding:10px 20px;background:#007bff;color:#fff;
                 text-decoration:none;border-radius:6px;font-weight:bold;">
                 Review & Sign
              </a>
            `,
          })
        )
      );
    }

    /* ---------------- ADMIN ALERT ---------------- */
    if (contactsWithMissingEmail.length > 0) {
      await transporter.sendMail({
        from: process.env.EMAIL,
        to: "silpa@snptaxandfinancials.com",
        subject: "#Proposal created – contact email missing",
        html: `
          <p>A proposal was created, but some contacts are missing email.</p>
          <p><b>Account:</b> ${account.accountName}</p>
          <p><b>Missing contacts:</b> ${contactsWithMissingEmail.length}</p>
          <p><b>Proposal:</b> ${finalProposalName}</p>
        `,
      });
    }

    return proposal;

  } catch (err) {
    console.error("? Proposal creation failed:", err);
    throw err;
  }
};
