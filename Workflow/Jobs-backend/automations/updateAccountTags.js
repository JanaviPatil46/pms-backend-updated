const mongoose = require("mongoose");
const Account = require("../Models/AccountModel");

const updateAccountTags = async (accountId, templateId, auto) => {
  if (!mongoose.Types.ObjectId.isValid(accountId)) {
    throw new Error("Invalid Account ID");
  }
console.log("update account is",accountId)
  if (!auto) return;

  const account = await Account.findById(accountId);
  if (!account) {
    throw new Error("Account not found");
  }
console.log("account details",account)
  const addTags = auto.addTags || [];
  const removeTags = auto.removeTags || [];

  // Convert existing tags to string array
  let currentTags = (account.tags || []).map(String);

  // ?? Remove tags (only if present)
  if (removeTags.length > 0) {
    currentTags = currentTags.filter(
      (tagId) => !removeTags.includes(tagId)
    );
  }

  // ?? Add tags (repeat allowed ? no duplicate change)
  for (const tagId of addTags) {
    if (!currentTags.includes(tagId)) {
      currentTags.push(tagId);
    }
  }

  account.tags = currentTags;
  await account.save();

  return {
    success: true,
    accountId,
    tags: currentTags,
  };
};

module.exports = updateAccountTags;
