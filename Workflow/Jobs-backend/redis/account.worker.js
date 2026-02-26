const { Worker } = require("bullmq");
const connection = require("./redis");
const Account = require("../Models/AccountModel");
const Job = require("../Models/JobModel.js");

const sendEmail = require("../automations/sendEmail");
const sendProposal = require("../automations/sendProposal");
const createOrganizer = require("../automations/createOrganizer");
const sendMessage = require("../automations/sendMessage");
const sendInvoice = require("../automations/sendInvoice");
const applyFolder = require("../automations/applyFolder");
const updateAccountTags = require("../automations/updateAccountTags");
const updateClientfacingJob = require("../automations/updateClient-facingJob");
const createTask = require("../automations/createTask")

// ?? TAG MATCH + DEBUG HELPER
const matchAutomationTags = (accountTags = [], selectedTags = []) => {
  const accountTagIds = accountTags.map(t => t.toString());
  const selectedTagIds = selectedTags.map(t => t.toString());

  if (!selectedTagIds.length) {
    return {
      matched: true,
      reason: "No selected tags (runs for all accounts)",
      matchedTag: null,
    };
  }

  const matchedTag = selectedTagIds.find(tagId =>
    accountTagIds.includes(tagId)
  );

  if (matchedTag) {
    return {
      matched: true,
      reason: "Tag matched",
      matchedTag,
    };
  }

  return {
    matched: false,
    reason: "No matching tags",
    matchedTag: null,
  };
};
let clientFacingStatus = null;
let clientFacingDescription = null;
let showInClientPortal = false;

new Worker(
  "account-jobs",
  async (job) => {
    const { accountId, automations,stageid,pipeline,jobTemplate,jobname,description,username,jobassignees,priority,absolutedates,startsin,startsinduration,
duein,dueinduration,showinclientportal,jobnameforclient,clientfacingstatus,clientfacingDescription,startdate,enddate } = job.data;
    console.log("\n===============================");
    console.log("?? JOB STARTED FOR ACCOUNT:", accountId);
    console.log("===============================");

    // ?? Fetch account tags once
    const account = await Account.findById(accountId).select("tags");

    if (!account) {
      console.warn("?? Account not found:", accountId);
      return;
    }

    // ?? AUTOMATION PREVIEW (TAG-BASED)
   // console.log("\n?? AUTOMATION PREVIEW:");
    const preview = automations.map(auto => {
      const result = matchAutomationTags(
        account.tags,
        auto.selectedTags
      );

      console.log(
        `${result.matched ? "?" : "?"} ${auto.type} | ${result.reason}` +
        (result.matchedTag ? ` | Matched Tag: ${result.matchedTag}` : "")
      );

      return {
        automationId: auto._id,
        type: auto.type,
        willRun: result.matched,
        matchedTag: result.matchedTag,
        reason: result.reason,
      };
    });

    // ?? EXECUTE ONLY MATCHED AUTOMATIONS
    for (const auto of automations) {

      const tagResult = matchAutomationTags(
        account.tags,
        auto.selectedTags
      );

      // ?? VISUAL DEBUG LOG
      console.log("\n?? Automation Debug:");
      console.log("   • Type:", auto.type);
      console.log("   • Account Tags:", account.tags);
      console.log("   • Selected Tags:", auto.selectedTags);
      console.log("   • Match Result:", tagResult);

      if (!tagResult.matched) {
        console.log(`?? Skipped "${auto.type}"`);
        continue;
      }

      console.log(
        `? Running "${auto.type}" | Matched Tag: ${tagResult.matchedTag}`
      );

      switch (auto.type) {
case "Update account tags":
          await updateAccountTags(accountId, auto.selectedtemp, auto);
          break;

        case "Send Email":
          await sendEmail(accountId, auto.selectedtemp, auto);
          break;

        case "Send Proposal/Els":
          await sendProposal(accountId, auto.selectedtemp, auto);
          break;

        case "Create Organizer":
          await createOrganizer(accountId, auto.selectedtemp, auto);
          break;

        case "Send message":
          await sendMessage(accountId, auto.selectedtemp, auto,username);
          break;

        case "Send Invoice":
          await sendInvoice(accountId, auto.selectedtemp, auto);
          break;


 case "Apply folder template":
          await applyFolder(accountId, auto.selectedtemp, auto);
          break;

case "Create Task":
        await createTask(accountId, auto.selectedtemp, auto);
          break;
case "Update client-facing job status":
 // Save values for Job creation
      clientFacingStatus = auto.selectedClientStatus;
      clientFacingDescription = auto.clientDescription;
      showInClientPortal = auto.status === true;
        // await updateClientfacingJob(accountId, auto.selectedtemp, auto);
          break;

        default:
          console.warn("? Unknown automation type:", auto.type);
      }
    }

    // ?? JOB LOG  stageid,pipeline,jobTemplate,jobname
    await Job.create({
      accounts: accountId,
      priority: priority,
pipeline:pipeline,
jobname:jobname,
templatename:jobTemplate,
stageid:stageid,
jobassignees:jobassignees,
description:description,
 showinclientportal: showInClientPortal,
  clientfacingstatus: clientFacingStatus,
  clientfacingDescription: clientFacingDescription,

         });

  
    console.log("? JOB COMPLETED FOR:", accountId);

    // ?? REQUIRED FOR waitUntilFinished
    return {
      accountId,
      jobId: Job._id,
    };
  },
  { connection, concurrency: 5 }
);
