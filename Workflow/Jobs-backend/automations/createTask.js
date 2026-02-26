const TaskTemplate = require("../Models/taskTemplateModel");
const TaskAccount = require("../Models/accountTasksModel");
const Accounts = require("../Models/AccountModel");
const nodemailer = require("nodemailer");





module.exports = async (accountId, templateId) => {
  try {
    console.log("?? Creating Organizer");

    // 1?? Fetch template
    const template = await TaskTemplate.findById(templateId).lean();
    if (!template) throw new Error("Organizer template not found");

    // 2?? Create organizer
    const Task = await TaskAccount.create({
      

  accounts: accountId,

       // job: jobId,
        templatename: template._id,
        taskname: template.templatename,
        status: template.status,
        taskassignees: template.taskassignees,
        priority: template.priority,
        description: template.description,
        tasktags: template.tasktags,
        issubtaskschecked: template.issubtaskschecked,
        startdate: template.startdate,
        enddate: template.enddate,
        subtasks: template.subtasks,
    });

   
      
    return Task ;

  } catch (err) {
    console.error("? Organizer creation failed:", err);
    throw err;
  }
};
