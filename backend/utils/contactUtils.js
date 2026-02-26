// utils/contactUtils.js
const Contact = require("../models/ContactNewModel");
const Account = require("../models/AccountNewModel")
//const generateContactCode = async (firstName = "", lastName = "") => {
 // const first = firstName?.charAt(0)?.toUpperCase() || "X";
 // const last = lastName?.charAt(0)?.toUpperCase() || "X";

 // const prefix = `${first}${last}`; // e.g. JD

  // Find the latest contactCode for this prefix
 // const lastContact = await Contact.findOne(
 //   { contactCode: { $regex: `^${prefix}\\d+$` } },
 //   { contactCode: 1 }
 // ).sort({ contactCode: -1 });

 // let nextNumber = 1;

 // if (lastContact?.contactCode) {
  //  const currentNumber = parseInt(
   //   lastContact.contactCode.replace(prefix, ""),
   //   10
  //  );
 //   nextNumber = currentNumber + 1;
//  }

  //return `${prefix}${nextNumber}`;
//};
const generateContactCode = async (firstName = "", lastName = "") => {
  const first = firstName?.charAt(0)?.toUpperCase() || "X";
  const last = lastName?.charAt(0)?.toUpperCase() || "X";
  const prefix = `${first}${last}`; // e.g., NS

  // 1?? Find all contact codes with this prefix
  const contacts = await Contact.find(
    { contactCode: { $regex: `^${prefix}\\d+$` } },
    { contactCode: 1 }
  );

  // 2?? Extract numbers and find the max
  let maxNumber = 0;
  contacts.forEach((c) => {
    const numberPart = parseInt(c.contactCode.replace(prefix, ""), 10);
    if (!isNaN(numberPart) && numberPart > maxNumber) {
      maxNumber = numberPart;
    }
  });

  // 3?? Next number
  const nextNumber = maxNumber + 1;

  // 4?? Return full contact code
  return `${prefix}${nextNumber}`;
};

const generateUniqueContactName = async (baseName) => {
  let finalName = baseName.trim();
  let count = 1;

  while (await Contact.exists({ contactName: finalName })) {
    count++;
    finalName = `${baseName} (${count})`;
  }

  return finalName;
};
const generateAccountCode = async (accountName = "") => {
  const words = accountName
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  let prefix = "XX";

  if (words.length === 1) {
    const letter = words[0].charAt(0).toUpperCase() || "X";
    prefix = `${letter}${letter}`;
  } 
  else if (words.length === 2) {
    prefix =
      words[0].charAt(0).toUpperCase() +
      words[1].charAt(0).toUpperCase();
  } 
  else if (words.length >= 3) {
    prefix =
      words[0].charAt(0).toUpperCase() +
      words[words.length - 1].charAt(0).toUpperCase();
  }

  // ?? Find last account with same prefix
  const lastAccount = await Account.findOne(
    { accountCode: { $regex: `^${prefix}\\d+$` } },
    { accountCode: 1 }
  ).sort({ accountCode: -1 });

  let nextNumber = 1;

  if (lastAccount?.accountCode) {
    const currentNumber = parseInt(
      lastAccount.accountCode.replace(prefix, ""),
      10
    );
    nextNumber = currentNumber + 1;
  }

  return `${prefix}${nextNumber}`;
};

module.exports = {
  generateContactCode,
  generateUniqueContactName ,generateAccountCode 
};
