//const { Queue ,QueueEvents } = require("bullmq");
//const connection = require("./redis");

//exports.accountQueue = new Queue("account-jobs",{ connection });

//exports.jobQueue = new Queue("job-stage-automations",{ connection });
//const queueEvents = new QueueEvents("job-stage-automations", { connection });





const { Queue, QueueEvents } = require("bullmq");
const connection = require("./redis");

const accountQueue = new Queue("account-jobs", { connection });
const jobQueue = new Queue("job-stage-automations", { connection });

// ? CREATE ONCE
const jobQueueEvents = new QueueEvents("job-stage-automations", { connection });
const accountQueueEvents = new QueueEvents("account-jobs", { connection });

// ? EXPORT EVERYTHING YOU NEED
module.exports = {
  accountQueue,
  jobQueue,
  jobQueueEvents,
 accountQueueEvents,
};
