const { Worker } = require("bullmq");
const connection = require("./redis");
const Account = require("../Models/AccountModel");
const Job = require("../Models/JobModel");

// Automations
const sendEmail = require("../automations/sendEmail");
const sendProposal = require("../automations/sendProposal");
const createOrganizer = require("../automations/createOrganizer");
const sendMessage = require("../automations/sendMessage");
const sendInvoice = require("../automations/sendInvoice");
const applyFolder = require("../automations/applyFolder");
const updateAccountTags = require("../automations/updateAccountTags");
const createTask = require("../automations/createTask");

// ? Tag matcher (same logic, simplified)
const matchAutomationTags = (accountTags = [], selectedTags = []) => {
  if (!selectedTags?.length) return true;

  const accountTagIds = accountTags.map(t => t.toString());
  return selectedTags.some(tag =>
    accountTagIds.includes(tag.toString())
  );
};

new Worker(
  "job-stage-automations",
  async (job) => {

   
    const {
      jobId,
      stageId,
      automations,
      username,
    } = job.data;
console.log("?? Job data:", job.data);




    console.log("\n===============================");
    console.log("?? JOB STAGE UPDATE STARTED:", jobId);
    console.log("===============================");

    // ?? Fetch job
    const jobDoc = await Job.findById(jobId);
console.log("Updating Job ID:", jobDoc );
    if (!jobDoc) {
      console.warn("? Job not found:", jobId);
      return;
    }
const accountId = jobDoc.accounts[0];
console.log("accountId ",accountId )
    // ?? Fetch account + tags
    const account = await Account.findById(accountId ).select("tags");
    if (!account) {
      console.warn("? Account not found:", accountId );
      return;
    }


    // ?? Local variables (IMPORTANT — no globals)
    let clientFacingStatus = jobDoc.clientfacingstatus || null;
    let clientFacingDescription = jobDoc.clientfacingDescription || null;
    let showInClientPortal = jobDoc.showinclientportal || false;

    // ?? RUN ONLY PROVIDED AUTOMATIONS
    for (const auto of automations) {

      const matched = matchAutomationTags(
        account.tags,
        auto.selectedTags
      );

      console.log("\n?? Automation Check:");
      console.log("   • Type:", auto.type);
      console.log("   • Matched:", matched);

      if (!matched) {
        console.log(`? Skipped "${auto.type}"`);
        continue;
      }

      console.log(`? Running "${auto.type}"`);

      switch (auto.type) {

        case "Update account tags":
          await updateAccountTags(accountId , auto.selectedtemp, auto);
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
          await sendMessage(
            accountId,
            auto.selectedtemp,
            auto,
            username
          );
          break;

        case "Send Invoice":
          await sendInvoice(accountId, auto.selectedtemp, auto);
          break;

        case "Apply folder template":
          await applyFolder(accountId, auto.selectedtemp, auto);
          break;

        case "Create Task":
          await createTask(accountId, auto.selectedtemp, auto, jobId);
          break;

        case "Update client-facing job status":
          clientFacingStatus = auto.selectedClientStatus;
          clientFacingDescription = auto.clientDescription;
          showInClientPortal = auto.status === true;
          break;

        default:
          console.warn("? Unknown automation:", auto.type);
      }
    }

    // ? UPDATE JOB ONLY AFTER ALL AUTOMATIONS
    await Job.findByIdAndUpdate(jobId, {
      stageid:stageId,
      showinclientportal: showInClientPortal,
      clientfacingstatus: clientFacingStatus,
      clientfacingDescription: clientFacingDescription,
    });

    console.log("? JOB STAGE UPDATED:",jobId);
  },
  { connection, concurrency: 5 }
);
