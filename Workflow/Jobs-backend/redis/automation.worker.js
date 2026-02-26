const { Worker } = require("bullmq");
const connection = require("./redis");

new Worker("automations", async job => {

  console.log(job.name, job.data.accountId);

  await new Promise(r => setTimeout(r, 2000)); // simulate work

},{ connection });
