const express = require("express");
const router = express.Router();
const {
  createFolder,
  setReadOnly,
  uploadFile,
  handleFolderUpload,
  updateMeta,
  listFolderContent,
  listFoldersAndFiles,
  deleteItem,trashItems,
  deleteFolder,
  setFileReadOnly,downloadItems, 
  moveItem,renameItem,updateStatus,clientListFoldersAndFiles,lockUnlockInvoice ,toggleApprovalStatus,uploadFolder, uploadFolderZipFplder,bulkDeleteItems,bulkSetReadOnly ,bulkMoveItems 
,mergeUnzippedFolderToTarget,removeNewTagFromFile ,listTrashedItems,restoreItem  ,bulkTrashItems ,listPendingApprovalDocuments,listPendingSignatureDocuments 
} = require("../controllers/accountFolderManagement");


// ----- Folder Operations -----
// Create new folder

router.post("/folder", createFolder);

// Lock or unlock folder (read-only)

router.post("/folder/readonly", setReadOnly);

// Upload entire folder (multiple files + subfolders)

router.post("/folder/upload", handleFolderUpload);

router.post("/download", downloadItems);

router.post("/delete", deleteItem);
// ?? Move file/folder to Trash (soft delete)
router.patch("/trash", trashItems);
router.post("/bulktrash",bulkTrashItems )
router.patch("/restore", restoreItem);
// ----- File Operations -----
// Upload single file to a specific folder

router.post("/file/upload", uploadFile);

// Lock or unlock a file (read-only)

router.post("/file/readonly", setFileReadOnly);

router.patch("/remove-new-tag", removeNewTagFromFile);

// ----- Metadata Operations -----
// Update metadata for file or folder (like invoiceId, tags, description, readOnly)

router.post("/meta", updateMeta);

// List folders/files
router.get("/list", listFolderContent);
router.get("/files/list", listFoldersAndFiles);
router.get("/list-trashed",listTrashedItems )
router.post("/upload-folder", uploadFolder .single("folderZip"), uploadFolderZipFplder);
// mergeUnzippedFolderToTarget
router.post(
  "/account-upload-folder",
  uploadFolder.single("folderZip"),
  mergeUnzippedFolderToTarget
);
router.get("/files/list/clientView", clientListFoldersAndFiles);
router.get(
  "/documents/pending-approvals",
  listPendingApprovalDocuments
);
router.get("/documents/pending-signature",listPendingSignatureDocuments )
router.post("/move", moveItem);
router.post("/rename", renameItem)
router.post("/updateStatus", updateStatus);
router.post("/invoice/lock-unlock", lockUnlockInvoice );
router.post("/file/approval-toggle", toggleApprovalStatus);
// Bulk operations (new)
router.post('/bulk-delete', bulkDeleteItems);
router.post('/bulk-lock', bulkSetReadOnly);
router.post('/bulk-move', bulkMoveItems);
module.exports = router;
