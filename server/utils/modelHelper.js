const { getStorageMode } = require('../config/database.js');
const { 
  userStore, 
  appointmentStore, 
  reportStore, 
  aiAnalysisStore,
  populate,
  populateMany 
} = require('../storage/inMemoryStore.js');
const User = require('../models/User.js');
const Appointment = require('../models/Appointment.js');
const Report = require('../models/Report.js');
const AIAnalysis = require('../models/AIAnalysis.js');

// Helper to get the appropriate model/store
const getUserModel = () => {
  return getStorageMode() ? userStore : User;
};

const getAppointmentModel = () => {
  return getStorageMode() ? appointmentStore : Appointment;
};

const getReportModel = () => {
  return getStorageMode() ? reportStore : Report;
};

const getAIAnalysisModel = () => {
  return getStorageMode() ? aiAnalysisStore : AIAnalysis;
};

const populateReference = async (doc, fields) => {
  const useInMemory = getStorageMode();

  if (useInMemory) {
    return populate(doc, fields);
  }

  if (!doc) return doc;

  const populatePath = fields.join(' ');

  if (typeof doc.populate === 'function') {
    return doc.populate(populatePath);
  }

  const Model = doc.constructor;
  if (Model?.populate) {
    return Model.populate(doc, populatePath);
  }

  return doc;
};

const populateReferences = async (docs, fields) => {
  const useInMemory = getStorageMode();

  if (useInMemory) {
    return populateMany(docs, fields);
  }

  if (!docs?.length) return docs;

  const populatePath = fields.join(' ');
  const Model = docs[0].constructor;

  if (Model?.populate) {
    return Model.populate(docs, populatePath);
  }

  return docs;
};

// Helper to handle select('+password') for in-memory
const findUserWithPassword = async (query) => {
  const useInMemory = getStorageMode();
  
  if (useInMemory) {
    return userStore.findOne(query);
  } else {
    return User.findOne(query).select('+password');
  }
};

const aggregateUserRoleCounts = async () => {
  const useInMemory = getStorageMode();

  if (useInMemory) {
    const users = await userStore.find({});
    return users.reduce(
      (acc, user) => {
        acc.totalUsers += 1;
        if (user.role === 'patient') acc.totalPatients += 1;
        if (user.role === 'doctor') acc.totalDoctors += 1;
        return acc;
      },
      { totalUsers: 0, totalPatients: 0, totalDoctors: 0 }
    );
  }

  const results = await User.aggregate([
    {
      $group: {
        _id: '$role',
        count: { $sum: 1 },
      },
    },
  ]);

  const counts = { totalUsers: 0, totalPatients: 0, totalDoctors: 0 };
  results.forEach(({ _id, count }) => {
    counts.totalUsers += count;
    if (_id === 'patient') counts.totalPatients = count;
    if (_id === 'doctor') counts.totalDoctors = count;
  });

  return counts;
};

const countInParallel = async (counts) => {
  const entries = Object.entries(counts);
  const values = await Promise.all(entries.map(([, fn]) => fn()));
  return entries.reduce((acc, [key], index) => {
    acc[key] = values[index];
    return acc;
  }, {});
};

module.exports = {
  getUserModel,
  getAppointmentModel,
  getReportModel,
  getAIAnalysisModel,
  populateReference,
  populateReferences,
  findUserWithPassword,
  aggregateUserRoleCounts,
  countInParallel,
};

