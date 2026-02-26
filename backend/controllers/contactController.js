const Contact = require('../models/ContactNewModel');
const Account = require('../models/AccountNewModel');
const { sendActivationEmail } = require('../utils/emailService');
const { generateContactCode,generateUniqueContactName  } = require("../utils/contactUtils");


// Create new contact
//exports.createContact = async (req, res) => {
 // try {
  //  const { 
  //    firstName, middleName, lastName, contactName, email, password, accountId,
   //   companyName, note, ssn, tags, country, streetAddress, city, state, 
   //   postalCode, phoneNumbers, active, login,personalMessage  // Added login here
   // } = req.body;

  //  let existing = await Contact.findOne({ email });
  //  if (existing) return res.status(409).json({ error: "Contact email is already taken" });

  //  const contact = new Contact({
  //    firstName, middleName, lastName, contactName, email, companyName, 
  //    note, ssn, tags, country, streetAddress, city, state, postalCode, 
  //    phoneNumbers, active,
   //  accountIds: accountId ? [accountId] : []
  //  });

    // If login is enabled, generate activation token and handle password
  //  if (login) {
     //  Generate activation token
 //     contact.generateActivationToken();
      
     // Don't set password until activation (more secure)
 //     contact.password = undefined;
 //   } else {
      // If login is not enabled, you can set a password or leave it empty
  //    if (password) {
    //    contact.password = password;
    //  }
 //  }

  //  await contact.save();

    // Send activation email if login is enabled
  //  if (login) {
   //   try {
    //    await sendActivationEmail(
       //   contact.email, 
//"nag.venkata@snpsofttech.com",
         // contact.activationToken,
        //  `${contact.firstName} ${contact.lastName}`,
//personalMessage
     //   );
        
    //   console.log(`Activation email sent to ${contact.email}`);
   //  } catch (emailError) {
      //  console.error('Failed to send activation email:', emailError);
       // // Don't fail the entire request if email fails
     // }
  //  }

 //   res.status(201).json(contact);
 // } catch (err) {
  //  res.status(500).json({ error: err.message });
 // }
//};

exports.createContact = async (req, res) => {
  try {
    const { 
      firstName,
      middleName,
      lastName,
      contactName,
      email,
      password,
      accountId,
      companyName,
      note,
      ssn,
      tags,
      country,
      streetAddress,
      city,
      state,
      postalCode,
      phoneNumbers = [],
      active,
      login,
      personalMessage
    } = req.body;

    // ?? 1. contactName is REQUIRED
    if (!contactName?.trim()) {
      return res.status(400).json({
        error: "Contact name is required",
      });
    }

    // ?? 2. Either email or phone number required
   const validPhoneNumbers = (phoneNumbers || []).filter(
  (p) => typeof p === "string" && p.trim() !== ""
);

if (!email?.trim() && validPhoneNumbers.length === 0) {
  return res.status(400).json({
    error: "Either email or phone number is required",
  });
}

    // ?? 3. Generate UNIQUE contactName
    const finalContactName = await generateUniqueContactName(contactName);

    // ?? 4. Generate contactCode (JD48)
    const contactCode = await generateContactCode(firstName, lastName);

    // ? 5. USE GENERATED VALUES HERE ??
    const contact = new Contact({
      firstName,
      middleName,
      lastName,
      contactName: finalContactName, // ? GENERATED NAME
      contactCode,                   // ? GENERATED CODE
      email,
      companyName,
      note,
      ssn,
      tags,
      country,
      streetAddress,
      city,
      state,
      postalCode,
      phoneNumbers,
      active: true,
      accountIds: accountId ? [accountId] : [],
    });

    // ?? Login logic
    if (login) {
      contact.generateActivationToken();
      contact.password = undefined;
    } else if (password) {
      contact.password = password;
    }

    await contact.save();

    // ?? Activation Email
    if (login) {
      try {
        await sendActivationEmail(
          contact.email, // use real email in prod
          contact.activationToken,
          finalContactName,
          personalMessage
        );
      } catch (err) {
        console.error("Activation email failed:", err);
      }
    }

    // ?? Return generated name to frontend
    res.status(201).json({
      ...contact.toObject(),
      suggestedContactName:
        finalContactName !== contactName ? finalContactName : null,
    });

  } catch (err) {
    console.error("Create contact error:", err);
    res.status(500).json({ error: err.message });
  }
};



// Update contact (can be used to add accountId or set password)
exports.updateContact = async (req, res) => {
  try {
    const { firstName, lastName, email, accountId, password, login } = req.body;

    const contact = await Contact.findById(req.params.id);
    if (!contact) return res.status(404).json({ error: "Contact not found" });

    if (firstName !== undefined) contact.firstName = firstName;
    if (lastName !== undefined) contact.lastName = lastName;
    if (email !== undefined) contact.email = email;
    
    // Handle password update
    if (password !== undefined) {
      contact.password = password;
    }

    // Handle login activation
    if (login && !contact.isActivated) {
      contact.generateActivationToken();
      // Send activation email
      try {
        await sendActivationEmail(
         // contact.email, 
"nag.venkata@snpsofttech.com",
          contact.activationToken,
          `${contact.firstName} ${contact.lastName}`
        );
      } catch (emailError) {
        console.error('Failed to send activation email:', emailError);
      }
    }

    if (accountId && !contact.accountIds.includes(accountId)) {
      contact.accountIds.push(accountId);
    }

    await contact.save();
    res.json(contact);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Update full contact details
exports.updateContactwithoutPassword = async (req, res) => {
  try {
    const updatedContact = await Contact.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true }
    );

    if (!updatedContact)
      return res.status(404).json({ error: "Contact not found" });

    res.json({
      message: "Contact updated successfully",
      contact: updatedContact,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get all contacts
exports.getContacts = async (req, res) => {
  try {
    const contacts = await Contact.find().populate("tags", "tagName tagColour").sort({ createdAt: -1 });
    res.json(contacts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.deleteContacts = async (req, res) => {
  try {
    const { ids } = req.body; // expecting array of contact IDs

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: "No contact IDs provided" });
    }

    // ? 1. Remove contact references from accounts
    await Account.updateMany(
      { "contacts.contact": { $in: ids } },
      { $pull: { contacts: { contact: { $in: ids } } } }
    );

    // ? 2. Delete contacts from DB
    await Contact.deleteMany({ _id: { $in: ids } });

    return res.status(200).json({
      message: "Contacts deleted and references removed from accounts successfully",
    });
  } catch (error) {
    console.error("Delete contacts error:", error);
    return res.status(500).json({ error: error.message });
  }
};

// Verify activation token
exports.verifyActivationToken = async (req, res) => {
  try {
    const { token } = req.params;
    
    const contact = await Contact.findOne({
      activationToken: token,
      activationTokenExpires: { $gt: new Date() }
    });
    
    if (!contact) {
      return res.status(400).json({ 
        error: 'Invalid or expired activation token' 
      });
    }
    
    res.json({ 
      success: true, 
      contact: { 
       // email: contact.email,
email:"nag.venkata@snpsofttech.com",
        name: `${contact.firstName} ${contact.lastName}`
      } 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Activate and set password
exports.activateAndSetPassword = async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;
    
    const contact = await Contact.findOne({
      activationToken: token,
      activationTokenExpires: { $gt: new Date() }
    });
    
    if (!contact) {
      return res.status(400).json({ 
        error: 'Invalid or expired activation token' 
      });
    }
    
    // Update password and activate account
    contact.password = password;
    contact.activateAccount();
    
    await contact.save();
    
    res.json({ 
      success: true, 
      message: 'Password set successfully. Your account is now active.' 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Resend activation email
exports.resendActivationEmail = async (req, res) => {
  try {
    const { contactId } = req.params;
const { personalMessage } = req.body;
    
    const contact = await Contact.findById(contactId);
    
    if (!contact) {
      return res.status(404).json({ error: 'Contact not found' });
    }
    
   // if (contact.isActivated) {
    //  return res.status(400).json({ error: 'Account is already activated' });
   // }
    
    // Generate new token
    contact.generateActivationToken();
    await contact.save();
    
    // Send activation email
    await sendActivationEmail(
     // contact.email, 
"nag.venkata@snpsofttech.com",
      contact.activationToken,
      `${contact.firstName} ${contact.lastName}`,
 personalMessage
    );
    
    res.json({ success: true, message: 'Activation email sent successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Get all contacts with only _id and contactName
exports.getContactNames = async (req, res) => {
  try {
    const contacts = await Contact.find({}, "_id contactName email")
      .sort({ contactName: 1 }); // Optional: alphabetical sorting

    res.json({
      success: true,
      data: contacts
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
// Get full contact details by ID
exports.getContactById = async (req, res) => {
  try {
    const { id } = req.params;

    const contact = await Contact.findById(id).populate("tags", "tagName tagColour")
     
    if (!contact) {
      return res.status(404).json({ error: "Contact not found" });
    }

    res.json({
      success: true,
      data: contact,
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const escapeRegex = (text = "") =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getNextContactCodeStart = async (firstName = "", lastName = "") => {
  const first = firstName?.charAt(0)?.toUpperCase() || "X";
  const last = lastName?.charAt(0)?.toUpperCase() || "X";
  const prefix = `${first}${last}`;

  const safePrefix = escapeRegex(prefix);
  const regex = new RegExp(`^${safePrefix}\\d+$`);

  const lastContact = await Contact.findOne(
    { contactCode: { $regex: regex } },
    { contactCode: 1 }
  ).sort({ contactCode: -1 });

  let startNumber = 1;

  if (lastContact?.contactCode) {
    startNumber =
      parseInt(lastContact.contactCode.replace(prefix, ""), 10) + 1;
  }

  return { prefix, startNumber };
};
const safeTrim = (val) =>
  typeof val === "string" ? val.trim() : val;
exports.createBulkContacts = async (req, res) => {
  try {
    const { contacts = [], accountId } = req.body;

    if (!Array.isArray(contacts) || contacts.length === 0) {
      return res.status(400).json({
        error: "Contacts array is required",
      });
    }

    const createdContacts = [];
    const errors = [];
    const codeCounters = {};

    for (let i = 0; i < contacts.length; i++) {
      const data = contacts[i];

      let {
        firstName,
        middleName,
        lastName,
        contactName,
        email,
        companyName,
        note,
        ssn,
        tags,
        country,
        streetAddress,
        city,
        state,
        postalCode,
        phoneNumbers = [],
        active = true,
      } = data;

      // ? Trim fields
      firstName = safeTrim(firstName);
      middleName = safeTrim(middleName);
      lastName = safeTrim(lastName);
      contactName = safeTrim(contactName);
      email = safeTrim(email);

      // ?? contactName REQUIRED
      if (!contactName) {
        errors.push({ index: i, error: "Contact name is required" });
        continue;
      }

      // ?? Generate UNIQUE contactName
      const finalContactName =
        await generateUniqueContactName(contactName);

      // ?? Prefix
      const first = firstName?.charAt(0)?.toUpperCase() || "X";
      const last = lastName?.charAt(0)?.toUpperCase() || "X";
      const prefix = `${first}${last}`;

      // ?? Initialize counter ONCE per prefix
      if (!codeCounters[prefix]) {
        codeCounters[prefix] =
          await getNextContactCodeStart(firstName, lastName);
      }

      // ?? Generate contactCode sequentially
      const contactCode = `${prefix}${codeCounters[prefix].startNumber}`;
      codeCounters[prefix].startNumber++;

      // ?? Save contact
      const contact = new Contact({
        firstName,
        middleName,
        lastName,
        contactName: finalContactName,
        contactCode,
        email,
        companyName,
        note,
        ssn,
        tags,
        country,
        streetAddress,
        city,
        state,
        postalCode,
        phoneNumbers,
        active,
        accountIds: accountId ? [accountId] : [],
      });

      await contact.save();

      createdContacts.push({
        ...contact.toObject(),
        suggestedContactName:
          finalContactName !== contactName ? finalContactName : null,
      });
    }

    return res.status(201).json({
      success: true,
      total: contacts.length,
      createdCount: createdContacts.length,
      failedCount: errors.length,
      createdContacts,
      errors,
    });

  } catch (err) {
    console.error("Bulk contact creation error:", err);
    res.status(500).json({ error: err.message });
  }
};
exports.createContactsBulkOnlySave = async (req, res) => {
  try {
    const { contacts } = req.body; // array of contacts

    const savedContacts = [];
    const skippedContacts = [];

    for (const data of contacts) {
      const { email, accountId, login, password, ...rest } = data;

      // Skip if email already exists
    //  const existing = await Contact.findOne({ email });
    //  if (existing) {
    //    skippedContacts.push({ email });
     //   continue;
    //  }

      const contact = new Contact({
        ...rest,
        email,
        accountIds: accountId ? [accountId] : []
      });

      // Just generate token if login is enabled (NO EMAIL)
      if (login) {
        contact.generateActivationToken();
        contact.password = undefined;
      } else if (password) {
        contact.password = password;
      }

      await contact.save();

      savedContacts.push(contact);
    }

    res.status(201).json({
      message: "Contacts saved successfully (no emails sent)",
      savedCount: savedContacts.length,
      skippedCount: skippedContacts.length,
      skippedContacts
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

