const fs = require("fs");
const path = require("path");
const fse = require("fs-extra");

// ?? adjust only if utils location differs

// ?? ABSOLUTE BASE PATHS (no __dirname guessing)
const BASE_UPLOAD_PATH =
  "/var/www/snp_backend_03/folder-management/uploads/FolderTemplates";

const ACCOUNTS_BASE_PATH =
  "/var/www/snp_backend_03/folder-management/uploads/accounts";

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) fs.mkdirSync(dirPath, { recursive: true });
}
function getMetaPath(folderPath, fileName = null) {
  ensureDir(folderPath);
  return fileName
    ? path.join(folderPath, `${fileName}.meta.json`)
    : path.join(folderPath, "folder.meta.json");
}

function readMeta(folderPath, fileName = null) {
  const metaPath = getMetaPath(folderPath, fileName);
  if (fs.existsSync(metaPath)) {
    try {
      return JSON.parse(fs.readFileSync(metaPath, "utf8"));
    } catch (err) {
      console.error("Error reading metadata:", metaPath, err);
      return {};
    }
  }
  return {};
}

function writeMeta(folderPath, data, fileName = null) {
  const metaPath = getMetaPath(folderPath, fileName);
  try {
    fs.writeFileSync(metaPath, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("Error writing metadata:", metaPath, err);
  }
}


module.exports = async (accountId, templateId) => {
  try {
    console.log("?? Applying folder template", { accountId, templateId });

    if (!accountId || !templateId) {
      throw new Error("accountId and templateId are required");
    }

    const templatePath = path.join(BASE_UPLOAD_PATH, templateId);
    const accountPath = path.join(ACCOUNTS_BASE_PATH, accountId);

    console.log("Template path:", templatePath);
    console.log("Account path:", accountPath);

    // Validate template exists
    if (!fs.existsSync(templatePath)) {
      throw new Error("Template not found");
    }

    // Ensure account directory exists
    ensureDir(accountPath);

    // Copy contents
    const templateContents = fs.readdirSync(templatePath);

    for (const item of templateContents) {
      await fse.copy(
        path.join(templatePath, item),
        path.join(accountPath, item)
      );
    }

    // Update metadata
    const updateMetaRecursive = (dir) => {
      const entries = fs.readdirSync(dir);

      for (const entry of entries) {
        const fullPath = path.join(dir, entry);

        if (fs.lstatSync(fullPath).isDirectory()) {
          const folderMeta = readMeta(fullPath);

          folderMeta.appliedToAccount = accountId;
          folderMeta.appliedAt = new Date().toISOString();
          folderMeta.originalTemplate = templateId;
          folderMeta.path = path
            .relative("/var/www/snp_backend_03/folder-template/uploads", fullPath)
            .replace(/\\/g, "/");

          writeMeta(fullPath, folderMeta);
          updateMetaRecursive(fullPath);
        } 
        else if (!entry.endsWith(".meta.json")) {
          const parentDir = path.dirname(fullPath);
          const fileName = path.basename(fullPath);
          const fileMeta = readMeta(parentDir, fileName);

          if (Object.keys(fileMeta).length) {
            fileMeta.appliedToAccount = accountId;
            fileMeta.appliedAt = new Date().toISOString();
            fileMeta.originalTemplate = templateId;
            fileMeta.path = path
              .relative("/var/www/snp_backend_03/folder-template/uploads", fullPath)
              .replace(/\\/g, "/");

            writeMeta(parentDir, fileMeta, fileName);
          }
        }
      }
    };

    updateMetaRecursive(accountPath);

    console.log("? Folder template applied successfully");

    return {
      success: true,
      accountId,
      templateId,
      appliedPath: `accounts/${accountId}`,
      copiedItems: templateContents,
    };

  } catch (err) {
    console.error("? Failed to apply folder template:", err);
    throw err;
  }
};
