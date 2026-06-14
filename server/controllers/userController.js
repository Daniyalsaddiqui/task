
const {
  getUserModel,
  getAppointmentModel,
  getAIAnalysisModel,
  getReportModel,
  aggregateUserRoleCounts,
  countInParallel,
} = require('../utils/modelHelper.js');
const { getCachedStats, setCachedStats } = require('../utils/statsCache.js');

const getUsers = async (req, res, next) => {
  try {
    const { role, search } = req.query;
    const User = getUserModel();
    let query = {};

    if (role) {
      query.role = role;
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    let users = await User.find(query);
    
    // Remove passwords and sort
    users = users.map(u => {
      const { password, ...userWithoutPassword } = u;
      return userWithoutPassword;
    });
    
    users.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    users = users.slice(0, 100);

    res.json({
      success: true,
      count: users.length,
      users
    });
  } catch (error) {
    next(error);
  }
};

const getUserById = async (req, res, next) => {
  try {
    const User = getUserModel();
    let user = await User.findById(req.params.id);
    
    // Remove password
    if (user && user.password) {
      const { password, ...userWithoutPassword } = user;
      user = userWithoutPassword;
    }
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      success: true,
      user
    });
  } catch (error) {
    next(error);
  }
};

const updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const allowedUpdates = ['name', 'phone', 'dateOfBirth', 'address', 'specialization', 'licenseNumber', 'bloodGroup', 'emergencyContact', 'isActive', 'role'];
    const updates = Object.keys(req.body);
    const isValidOperation = updates.every(update => allowedUpdates.includes(update));

    if (!isValidOperation) {
      return res.status(400).json({ message: 'Invalid updates' });
    }

    const User = getUserModel();
    let user = await User.findByIdAndUpdate(
      id,
      req.body,
      { new: true, runValidators: true }
    );
    
    // Remove password
    if (user && user.password) {
      const { password, ...userWithoutPassword } = user;
      user = userWithoutPassword;
    }

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      success: true,
      user
    });
  } catch (error) {
    next(error);
  }
};

const deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Don't allow self-deletion
    if (id === req.user.id) {
      return res.status(400).json({ message: 'Cannot delete your own account' });
    }

    const User = getUserModel();
    const user = await User.findByIdAndDelete(id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      success: true,
      message: 'User deleted'
    });
  } catch (error) {
    next(error);
  }
};

const computeStats = async (userId, role) => {
  const Appointment = getAppointmentModel();
  const AIAnalysis = getAIAnalysisModel();

  if (role === 'admin') {
    const [userCounts, appointmentCounts] = await Promise.all([
      aggregateUserRoleCounts(),
      countInParallel({
        totalAppointments: () => Appointment.countDocuments(),
        totalAnalyses: () => AIAnalysis.countDocuments(),
        pendingAppointments: () => Appointment.countDocuments({ status: 'pending' }),
      }),
    ]);

    return {
      ...userCounts,
      ...appointmentCounts,
    };
  }

  if (role === 'doctor') {
    const [counts, myPatients] = await Promise.all([
      countInParallel({
        myAppointments: () => Appointment.countDocuments({ doctor: userId }),
        pendingAppointments: () => Appointment.countDocuments({ doctor: userId, status: 'pending' }),
        completedAppointments: () => Appointment.countDocuments({ doctor: userId, status: 'completed' }),
        myAnalyses: () => AIAnalysis.countDocuments({ doctor: userId }),
      }),
      Appointment.distinct('patient', { doctor: userId }),
    ]);

    return {
      ...counts,
      totalPatients: myPatients.length,
    };
  }

  const Report = getReportModel();

  return countInParallel({
    myAppointments: () => Appointment.countDocuments({ patient: userId }),
    upcomingAppointments: () => Appointment.countDocuments({
      patient: userId,
      status: { $in: ['pending', 'confirmed'] },
      appointmentDate: { $gte: new Date() },
    }),
    myReports: () => Report.countDocuments({ patient: userId }),
    myAnalyses: () => AIAnalysis.countDocuments({ patient: userId }),
  });
};

const getStats = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const role = req.user.role;

    const cached = getCachedStats(userId, role);
    if (cached) {
      return res.json({
        success: true,
        stats: cached,
        cached: true,
      });
    }

    const stats = await computeStats(userId, role);
    setCachedStats(userId, role, stats);

    res.json({
      success: true,
      stats,
    });
  } catch (error) {
    next(error);
  }
};

const getHealthTrends = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const role = req.user.role;

    const AIAnalysis = getAIAnalysisModel();
    let analyses = [];

    // For admin, get all analyses; for others, get their own
    if (role === 'admin') {
      analyses = await AIAnalysis.find({});
    } else {
      analyses = await AIAnalysis.find({ patient: userId });
    }
    
    // Sort by creation date
    analyses.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

    const trends = analyses.map(analysis => ({
      date: analysis.createdAt,
      severity: analysis.aiResponse?.severity || 'low',
      confidence: analysis.aiResponse?.confidence || 0,
      accuracy: analysis.accuracy || null,
      diagnosisCount: analysis.aiResponse?.possibleDiagnosis?.length || 0
    }));

    res.json({
      success: true,
      trends
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
  getStats,
  getDashboardStats: getStats,
  getHealthTrends,
};
