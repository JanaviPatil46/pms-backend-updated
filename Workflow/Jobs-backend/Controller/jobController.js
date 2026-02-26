const Job = require("../Models/JobModel");
const Pipeline = require("../Models/pipelineTemplateModel");
const mongoose = require("mongoose");
const Accounts = require("../Models/AccountModel");
const Contacts = require("../Models/contactsModel")
const User = require("../Models/userModel");
const Tags = require("../Models/tagsModel");
const ClientFacingjobStatus = require("../Models/clientfacingjobstatusesModel.js");
const Task = require("../Models/accountTasksModel.js")
const { accountQueue,accountQueueEvents  } = require("../redis/queues.js");
const { jobQueue,jobQueueEvents } = require("../redis/queues.js");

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
const replacePlaceholders = (template, data) => {
  return template.replace(/\[([\w\s]+)\]/g, (match, placeholder) => {
    return data[placeholder.trim()] || "";
  });
};
//get all JobTemplate
const getJobs = async (req, res) => {
  try {
    const job = await Job.find({}).sort({ createdAt: -1 });
    res.status(200).json({ message: "Job retrieved successfully", job });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Get Jobs by Account ID
// const getJobsByAccount = async (req, res) => {
//   try {
//     // Extract accountId from the request parameters or query
//     const { accountId } = req.params; // or req.query if passed in query string
    
//     // Find jobs where the accountId exists in the "accounts" array
//     const jobs = await Job.find({ accounts: accountId }).populate({
//       path: "pipeline",
//       model: "pipeline",
      
//     });

//     if (jobs.length === 0) {
//       return res.status(404).json({ message: "No jobs found for this account" });
//     }

//     res.status(200).json({ message: "Jobs retrieved successfully", jobs });
//   } catch (error) {
//     res.status(500).json({ error: error.message });
//   }
// };


// const getJobsByAccount = async (req, res) => {
//   try {
//     const { accountId } = req.params;
//     const accountIdsArray = accountId.split(",");

//     // Fetch jobs where the accountId exists in the "accounts" array
//     const jobs = await Job.find({ accounts: { $in: accountIdsArray } })
//       .populate({ path: "pipeline", model: "pipeline" })
//       .populate({ path: "accounts", model: "Accounts" });

//     const jobList = [];

//     for (const job of jobs) {
//       const accountsname = job.accounts.map((account) => account.accountName);
//       const accountId = job.accounts.map((account) => account._id);

//       // Fetch account and associated contacts
//       const account = await Accounts.findById(accountId).populate("contacts");
//       const validContacts = account.contacts.filter((contact) => contact.login);

//       if (validContacts.length === 0) {
//         return res.status(400).json({ status: 400, message: "No contacts with login enabled." });
//       }

//       // Select the first valid contact
//       const contact = validContacts[0];

//       // Data for placeholder replacement
//       const placeholderData = {
//         ACCOUNT_NAME: accountsname.join(", "),
//         FIRST_NAME: contact.firstName,
//         MIDDLE_NAME: contact.middleName,
//         LAST_NAME: contact.lastName,
//         CONTACT_NAME: contact.contactName,
//         COMPANY_NAME: contact.companyName,
//         COUNTRY: contact.country,
//         STREET_ADDRESS: contact.streetAddress,
//         STATEPROVINCE: contact.state,
//         PHONE_NUMBER: contact.phoneNumbers,
//         ZIPPOSTALCODE: contact.postalCode,
//         CITY: contact.city,
//       };

//       // Replace placeholders in jobname
//       const jobName = replacePlaceholders(job.jobname, placeholderData);

//       jobList.push({
//         id: job._id,
//         Name: jobName,
//         Pipeline: job.pipeline?.pipelineName || null,
//         Accounts: accountsname,
//       });
//     }

//     res.status(200).json({ message: "Jobs retrieved successfully", jobList });
//   } catch (error) {
//     res.status(500).json({ error: error.message });
//   }
// };

const getJobsByAccount = async (req, res) => {
  try {
    const { accountId } = req.params;
    const accountIdsArray = accountId.split(",");

    // Fetch jobs where the accountId exists in the "accounts" array
    const jobs = await Job.find({ accounts: { $in: accountIdsArray } })
      .populate({ path: "pipeline", model: "pipeline" })
      .populate({ path: "accounts", model: "clientAccount" });

    const jobList = [];

    // Date placeholders
    const currentDate = new Date();
    const lastDay = new Date(currentDate);
    lastDay.setDate(lastDay.getDate() - 1);
    const nextDay = new Date(currentDate);
    nextDay.setDate(nextDay.getDate() + 1);

    const placeholderData = {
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
        return data[placeholder.trim()] || "";
      });
    };

    for (const job of jobs) {
      const accountsname = job.accounts.map((account) => account.accountName);
      const accountIds = job.accounts.map((account) => account._id);

      // Add account name into placeholder data
      const finalPlaceholders = {
        ...placeholderData,
        ACCOUNT_NAME: accountsname.join(", "),
      };

      const jobName = replacePlaceholders(job.jobname, finalPlaceholders);

      jobList.push({
        id: job._id,
        Name: jobName,
        Pipeline: job.pipeline?.pipelineName || null,
        Accounts: accountsname,
        AccountId: accountIds,
      });
    }

    res.status(200).json({ message: "Jobs retrieved successfully", jobList });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Get job count
const getJobsCount = async (req, res) => {
  try {
    const jobCount = await Job.countDocuments(); // Get count of all jobs
    res.status(200).json({ message: "Job count retrieved successfully", count: jobCount });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Get count of active jobs
const getActiveJobCount = async (req, res) => {
  try {
    const activeJobCount = await Job.countDocuments({ active: true }); // Count active jobs
    res.status(200).json({ message: "Active job count retrieved successfully", count: activeJobCount });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};


// Get count of inactive jobs
const getInactiveJobCount = async (req, res) => {
  try {
    const inactiveJobCount = await Job.countDocuments({ active: false }); // Count inactive jobs
    res.status(200).json({ message: "Inactive job count retrieved successfully", count: inactiveJobCount });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};


//Get a single JobTemplate
const getJob = async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(404).json({ error: "Invalid Job ID" });
  }

  try {
    const job = await Job.findById(id);

    if (!job) {
      return res.status(404).json({ error: "No such Job" });
    }

    res.status(200).json({ message: "Job retrieved successfully", job });
  } catch (error) {
    res.status(500).json({ error: error.message });
    console.log(error.message);
  }
};


//POST a new JobTemplate
const createJob = async (req, res) => {
  const {
    accounts,
    pipeline,
    stageid,
    templatename,
    jobname,
    addShortCode,
    jobassignees,
    priority,
    description,
    absolutedates,
    startsin,
    startsinduration,
    duein,
    dueinduration,
    startdate,
    enddate,
    comments,
    showinclientportal,
    jobnameforclient,
    clientfacingstatus,
    clientfacingDescription,
    active,
  } = req.body;

  try {
    // Find the pipeline associated with the job
    const jobPipeline = await Pipeline.findById(pipeline);
    // Get the ID of the first stage in the pipeline
    const defaultStageId =
      jobPipeline.stages.length > 0 ? jobPipeline.stages[0]._id : null;
    // Use the provided stageid or defaultStageId if not provided
    const selectedStageId = stageid || defaultStageId;


    let createdJobs = [];

    for (const accountid of accounts) {
      const newJob = await Job.create({
        accounts: accountid,
        pipeline,
        stageid: selectedStageId,
        templatename,
        jobname,
        addShortCode,
        jobassignees,
        priority,
        description,
        absolutedates,
        startsin,
        startsinduration,
        duein,
        dueinduration,
        startdate,
        enddate,
        comments,
        showinclientportal,
        jobnameforclient,
        clientfacingstatus,
        clientfacingDescription,
        active,
      });
      createdJobs.push(newJob); 
    }
    return res.status(201).json({ message: "Job created successfully",createdJobs });
 
  } catch (error) {
    console.error("Error creating Job:", error);
    return res.status(500).json({ error: "Error creating Job" });
  }
};

//delete a JobTemplate

// const deleteJob = async (req, res) => {
//   const { id } = req.params;

//   if (!mongoose.Types.ObjectId.isValid(id)) {
//     return res.status(404).json({ error: "Invalid Job ID" });
//   }

//   try {
//     const deletedJob = await Job.findByIdAndDelete({ _id: id });
//     if (!deletedJob) {
//       return res.status(404).json({ error: "No such Job" });
//     }
//     res.status(200).json({ message: "Job deleted successfully", deletedJob });
//   } catch (error) {
//     return res.status(500).json({ error: error.message });
//   }
// };

const deleteJob = async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(404).json({ error: "Invalid Job ID" });
  }

  try {
    const deletedJob = await Job.findByIdAndDelete(id);
    if (!deletedJob) {
      return res.status(404).json({ error: "No such Job" });
    }

    // Remove the job reference from all tasks that were linked to this job
    await Task.updateMany({ job: id }, { $unset: { job: "" } });

    res.status(200).json({ message: "Job deleted successfully, tasks updated", deletedJob });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};


//update a new tasktemplate
const updateJob = async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(404).json({ error: "Invalid Job ID" });
  }

  try {
    const updatedJob = await Job.findOneAndUpdate(
      { _id: id },
      { ...req.body },
      { new: true }
    );

    if (!updatedJob) {
      return res.status(404).json({ error: "No such Job" });
    }

    res.status(200).json({ message: "Job Updated successfully", updatedJob });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

const getJobList = async (req, res) => {
  try {
    const jobs = await Job.find()
      .populate({ path: "accounts", model: "clientAccount" })
      .populate({
        path: "pipeline",
        model: "pipeline",
        populate: { path: "stages", model: "stage" },
      })
      .populate({ path: "jobassignees", model: "User" })
      .populate({ path: "clientfacingstatus", model: "ClientFacingjobStatus" });

    const jobList = [];

    for (const job of jobs) {
      // Fetching the pipeline document for each job
      const pipeline = await Pipeline.findById(job.pipeline);

      if (!pipeline) {
        // If pipeline is not found, skip this job
        continue;
      }

      const jobAssigneeNames = job.jobassignees.map(
        (assignee) => assignee.username
      );

      const accountsname = job.accounts.map((account) => account.accountName);
      const accountId = job.accounts.map((account) => account._id);

     
      // Fetch account and associated contacts
      const account = await Accounts.findById(
        accountId
      ).populate("contacts");

            let stageNames = null;

      if (Array.isArray(job.stageid)) {
        // Iterate over each stage ID and find the corresponding stage name
        stageNames = [];
        for (const stageId of job.stageid) {
          const matchedStage = pipeline.stages.find((stage) =>
            stage._id.equals(stageId)
          );
          if (matchedStage) {
            stageNames.push(matchedStage.name);
          }
        }
      } else {
        // If job.stageid is not an array, convert it to an array containing a single element
        const matchedStage = pipeline.stages.find((stage) =>
          stage._id.equals(job.stageid)
        );
        if (matchedStage) {
          stageNames = [matchedStage.name];
        }
      }
      const clientFacingStatus = job.clientfacingstatus
        ? {
            statusId: job.clientfacingstatus._id,
            statusName: job.clientfacingstatus.clientfacingName,
            statusColor: job.clientfacingstatus.clientfacingColour,
            // description: job.clientfacingstatus.description,
            // Include other fields from clientfacingstatus as needed
          }
        : null;

        const emailPromises = validContacts.map(async (contactId) => {
          const contact = await Contacts.findById(contactId);
          const placeholderData = {
            ACCOUNT_NAME: accountsname.join(", "),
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
    
          // Replace placeholders in jobname and description
          const jobName = replacePlaceholders(job.jobname, placeholderData);
          const jobDescription = replacePlaceholders(
            job.description,
            placeholderData
          );
    
          jobList.push({
            id: job._id,
            Name: jobName,
            JobAssignee: jobAssigneeNames,
            Pipeline: pipeline ? pipeline.pipelineName : null,
            Stage: stageNames,
            Account: accountsname,
            AccountId: accountId,
            ClientFacingStatus: clientFacingStatus,
            StartDate: job.startdate,
            DueDate: job.enddate,
            Priority: job.priority,
            Description: jobDescription,
            StartsIn: job.startsin
              ? `${job.startsin} ${job.startsinduration}`
              : null,
            DueIn: jobs.duein ? `${jobs.duein} ${jobs.dueinduration}` : null,
            createdAt: job.createdAt,
            updatedAt: job.updatedAt,
          });
        })
      // Data for placeholder replacement
      await Promise.all(emailPromises);
    }

    res
      .status(200)
      .json({ message: "JobTemplate retrieved successfully", jobList });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// const getActiveJobList = async (req, res) => {
//   try {
//     const { isActive } = req.params;
//     const jobs = await Job.find({ active: isActive })
//       .populate({ path: "accounts", model: "Accounts" })
//       .populate({
//         path: "pipeline",
//         model: "pipeline",
//         populate: { path: "stages", model: "stage" },
//       })
//       .populate({ path: "jobassignees", model: "User" })
//       .populate({ path: "clientfacingstatus", model: "ClientFacingjobStatus" });
//     const jobList = [];

//     for (const job of jobs) {
//       // Fetching the pipeline document for each job
//       const pipeline = await Pipeline.findById(job.pipeline);

//       if (!pipeline) {
//         // If pipeline is not found, skip this job
//         continue;
//       }

//       const jobAssigneeNames = job.jobassignees.map(
//         (assignee) => assignee.username
//       );

//       const accountsname = job.accounts.map((account) => account.accountName);
//       const accountId = job.accounts.map((account) => account._id);

//       // Fetch account and associated contacts
//       const account = await Accounts.findById(
//         accountId
//       ).populate("contacts");

//       const validContacts = account.contacts.filter((contact) => contact.login);
//       if (validContacts.length === 0) {
//         return res
//           .status(400)
//           .json({
//             status: 400,
//             message: "No contacts with login enabled.",
//           });
//       }
//       let stageNames = null;

//       if (Array.isArray(job.stageid)) {
//         // Iterate over each stage ID and find the corresponding stage name
//         stageNames = [];
//         for (const stageId of job.stageid) {
//           const matchedStage = pipeline.stages.find((stage) =>
//             stage._id.equals(stageId)
//           );
//           if (matchedStage) {
//             stageNames.push(matchedStage.name);
//           }
//         }
//       } else {
//         // If job.stageid is not an array, convert it to an array containing a single element
//         const matchedStage = pipeline.stages.find((stage) =>
//           stage._id.equals(job.stageid)
//         );
//         if (matchedStage) {
//           stageNames = [matchedStage.name];
//         }
//       }
//       const clientFacingStatus = job.clientfacingstatus
//         ? {
//             statusId: job.clientfacingstatus._id,
//             statusName: job.clientfacingstatus.clientfacingName,
//             statusColor: job.clientfacingstatus.clientfacingColour,
//             // description: job.clientfacingstatus.description,
//             // Include other fields from clientfacingstatus as needed
//           }
//         : null;
//         const emailPromises = validContacts.map(async (contactId) => {
//           const contact = await Contacts.findById(contactId);
//           const placeholderData = {
//             ACCOUNT_NAME: accountsname.join(", "),
//             FIRST_NAME: contact.firstName,
//             MIDDLE_NAME: contact.middleName,
//             LAST_NAME: contact.lastName,
//             CONTACT_NAME: contact.contactName,
//             COMPANY_NAME: contact.companyName,
//             COUNTRY: contact.country,
//             STREET_ADDRESS: contact.streetAddress,
//             STATEPROVINCE: contact.state,
//             PHONE_NUMBER: contact.phoneNumbers,
//             ZIPPOSTALCODE: contact.postalCode,
//             CITY: contact.city,
//             CURRENT_DAY_FULL_DATE: currentFullDate,
//             CURRENT_DAY_NUMBER: currentDayNumber,
//             CURRENT_DAY_NAME: currentDayName,
//             CURRENT_WEEK: currentWeek,
//             CURRENT_MONTH_NUMBER: currentMonthNumber,
//             CURRENT_MONTH_NAME: currentMonthName,
//             CURRENT_QUARTER: currentQuarter,
//             CURRENT_YEAR: currentYear,
//             LAST_DAY_FULL_DATE: lastDayFullDate,
//             LAST_DAY_NUMBER: lastDayNumber,
//             LAST_DAY_NAME: lastDayName,
//             LAST_WEEK: lastWeek,
//             LAST_MONTH_NUMBER: lastMonthNumber,
//             LAST_MONTH_NAME: lastMonthName,
//             LAST_QUARTER: lastQuarter,
//             LAST_YEAR: lastYear,
//             NEXT_DAY_FULL_DATE: nextDayFullDate,
//             NEXT_DAY_NUMBER: nextDayNumber,
//             NEXT_DAY_NAME: nextDayName,
//             NEXT_WEEK: nextWeek,
//             NEXT_MONTH_NUMBER: nextMonthNumber,
//             NEXT_MONTH_NAME: nextMonthName,
//             NEXT_QUARTER: nextQuarter,
//             NEXT_YEAR: nextYear,
//           };
    
//           // Replace placeholders in jobname and description
//           const jobName = replacePlaceholders(job.jobname, placeholderData);
//           const jobDescription = replacePlaceholders(
//             job.description,
//             placeholderData
//           );
    
//           jobList.push({
//             id: job._id,
//             Name: jobName,
//             JobAssignee: jobAssigneeNames,
//             Pipeline: pipeline ? pipeline.pipelineName : null,
//             Stage: stageNames,
//             Account: accountsname,
//             AccountId: accountId,
//             ClientFacingStatus: clientFacingStatus,
//             StartDate: job.startdate,
//             DueDate: job.enddate,
//             Priority: job.priority,
//             Description: jobDescription,
//             StartsIn: job.startsin
//               ? `${job.startsin} ${job.startsinduration}`
//               : null,
//             DueIn: jobs.duein ? `${jobs.duein} ${jobs.dueinduration}` : null,
//             createdAt: job.createdAt,
//             updatedAt: job.updatedAt,
//           });
//         })
//       // Data for placeholder replacement
//       await Promise.all(emailPromises);
//     }
   
//     res
//       .status(200)
//       .json({ message: "JobTemplate retrieved successfully", jobList });
//   } catch (error) {
//     res.status(500).json({ error: error.message });
//   }
// };




// const getActiveJobList = async (req, res) => {
//   try {
//     const { isActive } = req.params;
//     const jobs = await Job.find({ active: isActive })
//       .populate({ path: "accounts", model: "Accounts" })
//       .populate({
//         path: "pipeline",
//         model: "pipeline",
//         populate: { path: "stages", model: "stage" },
//       })
//       .populate({ path: "jobassignees", model: "User" })
//       .populate({ path: "clientfacingstatus", model: "ClientFacingjobStatus" }).sort({ createdAt: -1 });
//     const jobList = [];

//     for (const job of jobs) {
//       const pipeline = await Pipeline.findById(job.pipeline);
//       if (!pipeline) continue;

//       const jobAssigneeNames = job.jobassignees.map(
//         (assignee) => assignee.username
//       );

//       const accountsname = job.accounts.map((account) => account.accountName);
//       const accountId = job.accounts.map((account) => account._id);

//       const account = await Accounts.findById(accountId).populate("contacts");

//       const validContacts = account.contacts.filter((contact) => contact.login);

//       let stageNames = null;
//       if (Array.isArray(job.stageid)) {
//         stageNames = job.stageid
//           .map((stageId) =>
//             pipeline.stages.find((stage) => stage._id.equals(stageId))
//           )
//           .filter(Boolean)
//           .map((stage) => stage.name);
//       } else {
//         const matchedStage = pipeline.stages.find((stage) =>
//           stage._id.equals(job.stageid)
//         );
//         stageNames = matchedStage ? [matchedStage.name] : null;
//       }

//       const clientFacingStatus = job.clientfacingstatus
//         ? {
//             statusId: job.clientfacingstatus._id,
//             statusName: job.clientfacingstatus.clientfacingName,
//             statusColor: job.clientfacingstatus.clientfacingColour,
//           }
//         : null;

//       const commonPlaceholders = {
//         ACCOUNT_NAME: accountsname.join(", "),
//         CURRENT_DAY_FULL_DATE: currentFullDate,
//         CURRENT_DAY_NUMBER: currentDayNumber,
//         CURRENT_DAY_NAME: currentDayName,
//         CURRENT_WEEK: currentWeek,
//         CURRENT_MONTH_NUMBER: currentMonthNumber,
//         CURRENT_MONTH_NAME: currentMonthName,
//         CURRENT_QUARTER: currentQuarter,
//         CURRENT_YEAR: currentYear,
//         LAST_DAY_FULL_DATE: lastDayFullDate,
//         LAST_DAY_NUMBER: lastDayNumber,
//         LAST_DAY_NAME: lastDayName,
//         LAST_WEEK: lastWeek,
//         LAST_MONTH_NUMBER: lastMonthNumber,
//         LAST_MONTH_NAME: lastMonthName,
//         LAST_QUARTER: lastQuarter,
//         LAST_YEAR: lastYear,
//         NEXT_DAY_FULL_DATE: nextDayFullDate,
//         NEXT_DAY_NUMBER: nextDayNumber,
//         NEXT_DAY_NAME: nextDayName,
//         NEXT_WEEK: nextWeek,
//         NEXT_MONTH_NUMBER: nextMonthNumber,
//         NEXT_MONTH_NAME: nextMonthName,
//         NEXT_QUARTER: nextQuarter,
//         NEXT_YEAR: nextYear,
//       };

//       if (validContacts.length > 0) {
//         const emailPromises = validContacts.map(async (contactId) => {
//           const contact = await Contacts.findById(contactId);
//           const placeholderData = {
//             ...commonPlaceholders,
//             FIRST_NAME: contact.firstName || "",
//             MIDDLE_NAME: contact.middleName || "",
//             LAST_NAME: contact.lastName || "",
//             CONTACT_NAME: contact.contactName || "",
//             COMPANY_NAME: contact.companyName || "",
//             COUNTRY: contact.country || "",
//             STREET_ADDRESS: contact.streetAddress || "",
//             STATEPROVINCE: contact.state || "",
//             PHONE_NUMBER: contact.phoneNumbers || "",
//             ZIPPOSTALCODE: contact.postalCode || "",
//             CITY: contact.city || "",
//           };

//           const jobName = replacePlaceholders(job.jobname, placeholderData);
//           const jobDescription = replacePlaceholders(
//             job.description,
//             placeholderData
//           );

//           jobList.push({
//             id: job._id,
//             Name: jobName,
//             JobAssignee: jobAssigneeNames,
//             Pipeline: pipeline ? pipeline.pipelineName : null,
//             Stage: stageNames,
//             Account: accountsname,
//             AccountId: accountId,
//             ClientFacingStatus: clientFacingStatus,
//             StartDate: job.startdate,
//             DueDate: job.enddate,
//             Priority: job.priority,
//             Description: jobDescription,
//             StartsIn: job.startsin
//               ? `${job.startsin} ${job.startsinduration}`
//               : null,
//             DueIn: job.duein ? `${job.duein} ${job.dueinduration}` : null,
//             createdAt: job.createdAt,
//             updatedAt: job.updatedAt,
//           });
//         });
//         await Promise.all(emailPromises);
//       } else {
//         // Push job with non-contact placeholders only
//         const placeholderData = {
//           ...commonPlaceholders,
//           FIRST_NAME: "",
//           MIDDLE_NAME: "",
//           LAST_NAME: "",
//           CONTACT_NAME: "",
//           COMPANY_NAME: "",
//           COUNTRY: "",
//           STREET_ADDRESS: "",
//           STATEPROVINCE: "",
//           PHONE_NUMBER: "",
//           ZIPPOSTALCODE: "",
//           CITY: "",
//         };

//         const jobName = replacePlaceholders(job.jobname, placeholderData);
//         const jobDescription = replacePlaceholders(
//           job.description,
//           placeholderData
//         );

//         jobList.push({
//           id: job._id,
//           Name: jobName,
//           JobAssignee: jobAssigneeNames,
//           Pipeline: pipeline ? pipeline.pipelineName : null,
//           Stage: stageNames,
//           Account: accountsname,
//           AccountId: accountId,
//           ClientFacingStatus: clientFacingStatus,
//           StartDate: job.startdate,
//           DueDate: job.enddate,
//           Priority: job.priority,
//           Description: jobDescription,
//           StartsIn: job.startsin
//             ? `${job.startsin} ${job.startsinduration}`
//             : null,
//           DueIn: job.duein ? `${job.duein} ${job.dueinduration}` : null,
//           createdAt: job.createdAt,
//           updatedAt: job.updatedAt,
//         });
//       }
//     }

//     res
//       .status(200)
//       .json({ message: "JobTemplate retrieved successfully", jobList });
//   } catch (error) {
//     res.status(500).json({ error: error.message });
//   }
// };

const getActiveJobList = async (req, res) => {
  try {
    const { isActive } = req.params;
    const jobs = await Job.find({ active: isActive })
      .populate({ path: "accounts", model: "clientAccount" })
      .populate({
        path: "pipeline",
        model: "pipeline",
        populate: { path: "stages", model: "stage" },
      })
      .populate({ path: "jobassignees", model: "User" })
      .populate({ path: "clientfacingstatus", model: "ClientFacingjobStatus" })
      .sort({ createdAt: -1 });

    const jobList = [];

    // ? Build date placeholders
    const currentDate = new Date();
    const lastDay = new Date(currentDate);
    lastDay.setDate(lastDay.getDate() - 1);
    const nextDay = new Date(currentDate);
    nextDay.setDate(nextDay.getDate() + 1);

    const commonPlaceholders = {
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
        return data[placeholder.trim()] || "";
      });
    };

    for (const job of jobs) {
      const pipeline = await Pipeline.findById(job.pipeline);
      if (!pipeline) continue;

      const jobAssigneeNames = job.jobassignees.map(
        (assignee) => assignee.username
      );

      const accountsname = job.accounts.map((account) => account.accountName);
      const accountId = job.accounts.map((account) => account._id);

      let stageNames = null;
      if (Array.isArray(job.stageid)) {
        stageNames = job.stageid
          .map((stageId) =>
            pipeline.stages.find((stage) => stage._id.equals(stageId))
          )
          .filter(Boolean)
          .map((stage) => stage.name);
      } else {
        const matchedStage = pipeline.stages.find((stage) =>
          stage._id.equals(job.stageid)
        );
        stageNames = matchedStage ? [matchedStage.name] : null;
      }

      const clientFacingStatus = job.clientfacingstatus
        ? {
            statusId: job.clientfacingstatus._id,
            statusName: job.clientfacingstatus.clientfacingName,
            statusColor: job.clientfacingstatus.clientfacingColour,
          }
        : null;

      // ? Only account + dates (no contacts)
      const finalPlaceholders = {
        ...commonPlaceholders,
        ACCOUNT_NAME: accountsname.join(", "),
      };

      const jobName = replacePlaceholders(job.jobname, finalPlaceholders);
      const jobDescription = replacePlaceholders(job.description, finalPlaceholders);

      jobList.push({
        id: job._id,
        Name: jobName,
        JobAssignee: jobAssigneeNames,
        Pipeline: pipeline ? pipeline.pipelineName : null,
        Stage: stageNames,
        Account: accountsname,
        AccountId: accountId,
        visibilityForClient: job.showinclientportal,
        ClientFacingStatus: clientFacingStatus,
        StartDate: job.startdate,
        DueDate: job.enddate,
        Priority: job.priority,
        Description: jobDescription,
        StartsIn: job.startsin ? `${job.startsin} ${job.startsinduration}` : null,
        DueIn: job.duein ? `${job.duein} ${job.dueinduration}` : null,
        createdAt: job.createdAt,
        updatedAt: job.updatedAt,
      });
    }

    res.status(200).json({ message: "JobTemplate retrieved successfully", jobList });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
// jobassignees
const getActiveJobListByUserid = async (req, res) => {
  try {
    const { userid, isActive } = req.params;
    const jobs = await Job.find({ jobassignees: userid, active: isActive })
      .populate({ path: "accounts", model: "clientAccount" })
      .populate({
        path: "pipeline",
        model: "pipeline",
        populate: { path: "stages", model: "stage" },
      })
      .populate({ path: "jobassignees", model: "User" })
      .populate({ path: "clientfacingstatus", model: "ClientFacingjobStatus" })
      .sort({ createdAt: -1 });

    const jobList = [];

    // ? Build date placeholders once
    const currentDate = new Date();
    const lastDay = new Date(currentDate);
    lastDay.setDate(lastDay.getDate() - 1);
    const nextDay = new Date(currentDate);
    nextDay.setDate(nextDay.getDate() + 1);

    const commonPlaceholders = {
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

    // ? helper to replace placeholders
    const replacePlaceholders = (template, data) => {
      return template.replace(/\[([\w\s]+)\]/g, (match, placeholder) => {
        return data[placeholder.trim()] || "";
      });
    };

    for (const job of jobs) {
      const pipeline = await Pipeline.findById(job.pipeline);
      if (!pipeline) continue;

      const jobAssigneeNames = job.jobassignees.map(
        (assignee) => assignee.username
      );

      const accountsname = job.accounts.map((account) => account.accountName);
      const accountId = job.accounts.map((account) => account._id);

      let stageNames = null;
      if (Array.isArray(job.stageid)) {
        stageNames = job.stageid
          .map((stageId) =>
            pipeline.stages.find((stage) => stage._id.equals(stageId))
          )
          .filter(Boolean)
          .map((stage) => stage.name);
      } else {
        const matchedStage = pipeline.stages.find((stage) =>
          stage._id.equals(job.stageid)
        );
        stageNames = matchedStage ? [matchedStage.name] : null;
      }

      const clientFacingStatus = job.clientfacingstatus
        ? {
            statusId: job.clientfacingstatus._id,
            statusName: job.clientfacingstatus.clientfacingName,
            statusColor: job.clientfacingstatus.clientfacingColour,
          }
        : null;

      // ? Only account + dates (no contacts)
      const finalPlaceholders = {
        ...commonPlaceholders,
        ACCOUNT_NAME: accountsname.join(", "),
      };

      const jobName = replacePlaceholders(job.jobname, finalPlaceholders);
      const jobDescription = replacePlaceholders(job.description, finalPlaceholders);

      jobList.push({
        id: job._id,
        Name: jobName,
        JobAssignee: jobAssigneeNames,
        Pipeline: pipeline ? pipeline.pipelineName : null,
        Stage: stageNames,
        Account: accountsname,
        AccountId: accountId,
        ClientFacingStatus: clientFacingStatus,
        StartDate: job.startdate,
        DueDate: job.enddate,
        Priority: job.priority,
        Description: jobDescription,
        StartsIn: job.startsin ? `${job.startsin} ${job.startsinduration}` : null,
        DueIn: job.duein ? `${job.duein} ${job.dueinduration}` : null,
        createdAt: job.createdAt,
        updatedAt: job.updatedAt,
      });
    }

    res.status(200).json({ message: "JobTemplate retrieved successfully", jobList });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};



const getActiveJobListbyAccountId = async (req, res) => {
  try {
    const { isActive, accountid } = req.params;

     // Convert accountid string into an array
     const accountIdsArray = accountid.split(",");
console.log("accountIdsArray ",accountIdsArray )
    // Fetch jobs filtered by isActive and accountid
    const jobs = await Job.find({ active: isActive,  accounts: { $in: accountIdsArray }, })
      .populate({ path: "accounts", model: "clientAccount" })
      .populate({
        path: "pipeline",
        model: "pipeline",
      })
      .populate({ path: "jobassignees", model: "User" })
      .populate({ path: "clientfacingstatus", model: "ClientFacingjobStatus" });

    const jobList = [];
console.log("jobList",jobs )
    for (const job of jobs) {
      // Extract pipeline and stages
      const pipeline = job.pipeline;
     console.log("JOB PIPELINE",pipeline)
const stageid = job.stageid
 console.log("JOB stageid ",stageid )

 // Get all stage details (not just names)
      const stageDetails = Array.isArray(job.stageid)
        ? job.stageid
            .map((stageId) => {
              const matchedStage = pipeline?.stages?.find((stage) =>
                stage._id.equals(stageId)
              );
              return matchedStage ? matchedStage : null;
            })
            .filter(Boolean)
        : job.stageid
        ? [
            pipeline?.stages?.find((stage) => stage._id.equals(job.stageid)) || null
          ]
        : null;
      // Extract job assignee names and account names
      const jobAssigneeNames = job.jobassignees.map(
        (assignee) => assignee.username
      );
      const accountsname = job.accounts.map((account) => account.accountName);
      const accountId = job.accounts.map((account) => account._id);

      // Fetch account and associated contacts
      const account = await Accounts.findById(accountId).populate("contacts");
      // const validContacts = account.contacts.filter((contact) => contact.login);

      // if (validContacts.length === 0) {
      //   return res
      //     .status(400)
      //     .json({ status: 400, message: "No contacts with login enabled." });
      // }

      // Select the first valid contact (to prevent duplication)
      // const contact = validContacts[0];

      // Extract client-facing status
      const clientFacingStatus = job.clientfacingstatus
        ? {
            statusId: job.clientfacingstatus._id,
            statusName: job.clientfacingstatus.clientfacingName,
            statusColor: job.clientfacingstatus.clientfacingColour,
          }
        : null;

      // Data for placeholder replacement
      const placeholderData = {
        ACCOUNT_NAME: accountsname.join(", "),
        // FIRST_NAME: contact.firstName,
        // MIDDLE_NAME: contact.middleName,
        // LAST_NAME: contact.lastName,
        // CONTACT_NAME: contact.contactName,
        // COMPANY_NAME: contact.companyName,
        // COUNTRY: contact.country,
        // STREET_ADDRESS: contact.streetAddress,
        // STATEPROVINCE: contact.state,
        // PHONE_NUMBER: contact.phoneNumbers,
        // ZIPPOSTALCODE: contact.postalCode,
        // CITY: contact.city,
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

      // Replace placeholders in jobname and description
      const jobName = replacePlaceholders(job.jobname, placeholderData);
      const jobDescription = replacePlaceholders(job.description, placeholderData);

      // Push only one job per loop
      jobList.push({
        id: job._id,
        Name: jobName,
        JobAssignee: jobAssigneeNames,
        Pipeline: pipeline?.pipelineName || null,
        PipelineId: pipeline?._id,
        // Stage: stageNames,
        Stages: stageDetails,
        Account: accountsname,
        AccountId: accountId,
        visibilityForClient:job.showinclientportal,
        ClientFacingStatus: clientFacingStatus,
        StartDate: job.startdate,
        DueDate: job.enddate,
        Priority: job.priority,
        Description: jobDescription,
        StartsIn: job.startsin ? `${job.startsin} ${job.startsinduration}` : null,
        DueIn: job.duein ? `${job.duein} ${job.dueinduration}` : null,
        createdAt: job.createdAt,
        updatedAt: job.updatedAt,
      });
    }

    res.status(200).json({ message: "JobTemplate retrieved successfully", jobList });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
const getActiveJobListByAccountsPost = async (req, res) => {
  try {
    const { isActive, accountIds } = req.body;

    if (!Array.isArray(accountIds) || accountIds.length === 0) {
      return res.status(400).json({ message: "accountIds required" });
    }

    const jobs = await Job.find({
      active: isActive,
      accounts: { $in: accountIds },
    })
      .populate({ path: "accounts", model: "clientAccount" })
      .populate({ path: "pipeline", model: "pipeline" })
      .populate({ path: "jobassignees", model: "User" })
      .populate({
        path: "clientfacingstatus",
        model: "ClientFacingjobStatus",
      });

    const jobList = [];

    for (const job of jobs) {
      const pipeline = job.pipeline;

      const stageDetails = Array.isArray(job.stageid)
        ? job.stageid
            .map((stageId) =>
              pipeline?.stages?.find((s) => s._id.equals(stageId))
            )
            .filter(Boolean)
        : job.stageid
        ? pipeline?.stages?.find((s) => s._id.equals(job.stageid))
        : null;

      const jobAssigneeNames = job.jobassignees.map((u) => u.username);
      const accountsname = job.accounts.map((a) => a.accountName);
      const accountId = job.accounts.map((a) => a._id);
 // ? SAME placeholderData AS getActiveJobListbyAccountId
      const placeholderData = {
        ACCOUNT_NAME: accountsname.join(", "),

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

      // ? Replace placeholders
      const jobName = replacePlaceholders(
        job.jobname,
        placeholderData
      );

      const jobDescription = replacePlaceholders(
        job.description,
        placeholderData
      );
      const clientFacingStatus = job.clientfacingstatus
        ? {
            statusId: job.clientfacingstatus._id,
            statusName: job.clientfacingstatus.clientfacingName,
            statusColor: job.clientfacingstatus.clientfacingColour,
          }
        : null;

      jobList.push({
        id: job._id,
        Name: jobName,
        JobAssignee: jobAssigneeNames,
        Pipeline: pipeline?.pipelineName || null,
        PipelineId: pipeline?._id,
        Stages: stageDetails,
        Account: accountsname,
        AccountId: accountId,
        visibilityForClient: job.showinclientportal,
        ClientFacingStatus: clientFacingStatus,
        StartDate: job.startdate,
        DueDate: job.enddate,
        Priority: job.priority,
        Description: jobDescription,
        createdAt: job.createdAt,
        updatedAt: job.updatedAt,
      });
    }

    res.status(200).json({
      message: "Jobs fetched successfully",
      jobList,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
};
const getJobListbyid = async (req, res) => {
  const { id } = req.params;
  try {
    const jobs = await Job.findById(id)
      .populate({
        path: "accounts",
        model: "clientAccount",
        populate: {
          path: "tags",
          model: "Tags",
        },
      })
      .populate({
        path: "pipeline",
        model: "pipeline",
        populate: { path: "stages", model: "stage" },
      })
      .populate({ path: "jobassignees", model: "User" })
      .populate({ path: "clientfacingstatus", model: "ClientFacingjobStatus" });
    const pipeline = await Pipeline.findById(jobs.pipeline);

    let stageData  = null;

    if (Array.isArray(jobs.stageid)) {
      stageData  = [];
      for (const stageId of jobs.stageid) {
        const matchedStage = pipeline.stages.find((stage) =>
          stage._id.equals(stageId)
        );
        if (matchedStage) {
          stageData .push({ name: matchedStage.name, _id: matchedStage._id , automations: matchedStage.automations || [],});
        }
      }
    } else {
      const matchedStage = pipeline.stages.find((stage) =>
        stage._id.equals(jobs.stageid)
      );
      if (matchedStage) {
        stageData  = [{ name: matchedStage.name, _id: matchedStage._id, automations: matchedStage.automations || [], }];
      }
    }

    const jobList = {
      id: jobs._id,
      Name: jobs.jobname,
      JobAssignee: jobs.jobassignees,
      Pipeline: {
        _id: pipeline._id,
        Name: pipeline.pipelineName,
      },
      Stage: stageData ,
      Account: jobs.accounts,
      StartDate: jobs.startdate,
      DueDate: jobs.enddate,
      StartsIn: jobs.startsin
        ? `${jobs.startsin} ${jobs.startsinduration}`
        : null,
      DueIn: jobs.duein ? `${jobs.duein} ${jobs.dueinduration}` : null,
      Priority: jobs.priority,
      ClientFacingStatus: jobs.clientfacingstatus,
      ClientFacingDecription: jobs.clientfacingDescription,
      jobClientName: jobs.jobnameforclient,
      ShowinClientPortal: jobs.showinclientportal,
      Description: jobs.description,
      createdAt: jobs.createdAt,
      updatedAt: jobs.updatedAt,
    };

    res.status(200).json({ message: "Job by id retrieved successfully", jobList });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
const updatestgeidtojob = async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(404).json({ error: "Invalid Job ID" });
  }

  try {
    const updatedJob = await Job.findOneAndUpdate(
      { _id: id },
      { ...req.body },
      { new: true }
    );

    if (!updatedJob) {
      return res.status(404).json({ error: "No such Job" });
    }

    res
      .status(200)
      .json({ message: "Stage Id Updated successfully", updatedJob });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};
const getPipelinesFromJobList = async (req, res) => {
  try {
    const { userid, isActive } = req.params;
    const jobs = await Job.find({ jobassignees: userid, active: isActive })
      .populate({ path: "pipeline", model: "pipeline" })
      .sort({ createdAt: -1 });

    const pipeline = jobs.reduce((acc, job) => {
      if (job.pipeline && !acc.some((p) => p.id.equals(job.pipeline._id))) {
        acc.push({
          _id: job.pipeline._id,
          pipelineName: job.pipeline.pipelineName,
        });
      }
      return acc;
    }, []);

    res.status(200).json({ message: "Pipelines retrieved successfully", pipeline });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const deleteJobsByAccount = async (req, res) => {
  try {
    const { accountId } = req.params;
    const accountIdsArray = accountId.split(",");

    // Find jobs with any of the provided account IDs in the "accounts" array
    const jobsToDelete = await Job.find({ accounts: { $in: accountIdsArray } });

    if (jobsToDelete.length === 0) {
      return res.status(404).json({ message: "No jobs found for the given account ID(s)." });
    }

    // Delete the matching jobs
    const deleteResult = await Job.deleteMany({ accounts: { $in: accountIdsArray } });

    res.status(200).json({
      message: "Jobs deleted successfully",
      deletedJob: deleteResult,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};



//const createBulkJob = async(req,res)=>{

 // const { accounts, automations,stageid,pipeline,jobTemplate,jobname,description,username,jobassignees,priority,absolutedates,startsin,startsinduration,
//duein,dueinduration,showinclientportal,jobnameforclient,clientfacingstatus,clientfacingDescription,startdate,enddate } = req.body;

 // for(const acc of accounts){

  //  await accountQueue.add("ACCOUNT_JOB",{
   //   accountId: acc,
   //   automations,
//stageid,pipeline,jobTemplate,jobname,description,username,
//jobassignees,priority,absolutedates,startsin,startsinduration,
//duein,dueinduration,showinclientportal,jobnameforclient,clientfacingstatus,clientfacingDescription,startdate,enddate
   // });

  //}


//  res.json({
 //   message:`${accounts.length} jobs created`
 // });
 // };

const createBulkJob = async (req, res) => {
  try {
    const {
      accounts,
      automations,
      stageid,
      pipeline,
      jobTemplate,
      jobname,
      description,
      username,
      jobassignees,
      priority,
      absolutedates,
      startsin,
      startsinduration,
      duein,
      dueinduration,
      showinclientportal,
      jobnameforclient,
      clientfacingstatus,
      clientfacingDescription,
      startdate,
      enddate,
    } = req.body;

    if (!accounts || !accounts.length) {
      return res.status(400).json({ message: "No accounts provided" });
    }

    const jobs = [];

    for (const acc of accounts) {
      const job = await accountQueue.add("ACCOUNT_JOB", {
        accountId: acc,
        automations,
        stageid,
        pipeline,
        jobTemplate,
        jobname,
        description,
        username,
        jobassignees,
        priority,
        absolutedates,
        startsin,
        startsinduration,
        duein,
        dueinduration,
        showinclientportal,
        jobnameforclient,
        clientfacingstatus,
        clientfacingDescription,
        startdate,
        enddate,
      });

      jobs.push(job);
    }

    // ? WAIT FOR ALL JOBS TO FINISH
    const results = await Promise.all(
      jobs.map((job) => job.waitUntilFinished(accountQueueEvents))
    );

    res.json({
      success: true,
      message: `${results.length} jobs created successfully`,
      jobs: results, // optional: contains jobId + accountId
    });

  } catch (error) {
    console.error("Bulk job creation failed:", error);
    res.status(500).json({
      success: false,
      message: "Bulk job creation failed",
    });
  }
};

//const runStageAutomationsAndMoveJob = async (req, res) => {
 // const { jobId, stageId, automations} = req.body;
//console.log("req.body",req.body)
  //if (!jobId || !stageId ) {
  //  return res.status(400).json({ message: "Invalid payload" });
  //}

 // await jobQueue.add("JOB_STAGE_AUTOMATIONS", {
  //  jobId,
  //  stageId,
  //  automations,
    
 // });
//console.log("?? updateJobStage.worker LOADED");

 // res.json({
   // message: "Stage automations started",
  //});
//};

const runStageAutomationsAndMoveJob = async (req, res) => {
  const { jobId, stageId, automations } = req.body;

  if (!jobId || !stageId) {
    return res.status(400).json({ message: "Invalid payload" });
  }

  try {
    const job = await jobQueue.add("JOB_STAGE_AUTOMATIONS", {
      jobId,
      stageId,
      automations,
    });

    // ? Wait until worker completes
    await job.waitUntilFinished(jobQueueEvents);

    res.json({
      success: true,
      message: "Job moved successfully",
    });

  } catch (error) {
    console.error("Automation error:", error);
    res.status(500).json({
      success: false,
      message: "Job stage update failed",
    });
  }
};


module.exports = {
  getActiveJobCount ,
  getInactiveJobCount  ,
  getJobsCount,
  createJob,
  getJobs,
  getJob,
  deleteJob,
  updateJob,
  getJobList,
  getJobListbyid,
  updatestgeidtojob,
  getActiveJobList,
  getActiveJobListbyAccountId,
  getActiveJobListByUserid,
  getPipelinesFromJobList,
  getJobsByAccount,deleteJobsByAccount,getActiveJobListByAccountsPost ,createBulkJob ,runStageAutomationsAndMoveJob
};
