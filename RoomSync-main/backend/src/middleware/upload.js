// File upload settings for the Excel/CSV import
const multer = require('multer');
const path = require('path');

const upload = multer({
  storage: multer.memoryStorage(), // keep the file in memory, we don't need to save it
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (['.xlsx', '.xls', '.csv'].includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only .xlsx, .xls, or .csv files are allowed.'));
    }
  }
});

module.exports = upload;
