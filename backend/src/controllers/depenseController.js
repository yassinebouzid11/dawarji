const prisma = require('../config/database');

const getDepenses = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, transporteurId, name, startDate, endDate } = req.query;
    const skip = (page - 1) * limit;

    const where = {};
    if (transporteurId) where.transporteurId = parseInt(transporteurId);
    if (name) {
      where.transporteur = {
        name: {
          contains: name,
        },
      };
    }

    if (startDate || endDate) {
      where.date = {};
      if (startDate) {
        where.date.gte = new Date(startDate);
      }
      if (endDate) {
        where.date.lt = new Date(new Date(endDate).getTime() + 24 * 60 * 60 * 1000);
      }
    }

    // Role-based filtering
    if (req.user.role === 'TRANSPORTEUR') {
      where.transporteurId = req.user.id;
    }

    const depenses = await prisma.depense.findMany({
      where,
      skip: parseInt(skip),
      take: parseInt(limit),
      include: {
        transporteur: { select: { id: true, name: true, email: true } },
      },
    });

    const total = await prisma.depense.count({ where });

    const formattedDepenses = depenses.map((depense) => ({
      ...depense,
      date: depense.date ? depense.date.toLocaleDateString() : depense.date,
      createdAt: depense.createdAt ? depense.createdAt.toLocaleDateString() : depense.createdAt,
    }));
console.log(formattedDepenses);
    res.status(200).json({
      depenses: formattedDepenses,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

const getDepenseById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const depense = await prisma.depense.findUnique({
      where: { id: parseInt(id) },
      include: {
        transporteur: { select: { id: true, name: true, email: true } },
      },
    });

    if (!depense) {
      return res.status(404).json({ message: 'Depense not found' });
    }

    // Check permissions
    if (req.user.role === 'TRANSPORTEUR' && depense.transporteurId !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.status(200).json(depense);
  } catch (error) {
    next(error);
  }
};

const createDepense = async (req, res, next) => {
  try {
    const data = req.body;
    console.log('Creating depense with data:', data);
    const depense = await prisma.depense.create({
      data: {
        ...data,
        transporteurId: req.user.id,
      },
      include: {
        transporteur: { select: { id: true, name: true, email: true } },
      },
    });
    console.log('Created depense:', depense);
    res.status(201).json(depense);
  } catch (error) {
    next(error);
  }
};

const updateDepense = async (req, res, next) => {
  try {
    const { id } = req.params;
    const data = req.body;
    console.log(`Updating depense ${id} with data:`, data);
    const depense = await prisma.depense.update({
      where: { id: parseInt(id) },
      data: {
        ...data,
        date: new Date(data.date),
      },
      include: {
        transporteur: { select: { id: true, name: true, email: true } },
      },
    });
    res.status(200).json(depense);
  } catch (error) {
    next(error);
  }
};

const deleteDepense = async (req, res, next) => {
  try {
    const { id } = req.params;
    await prisma.depense.delete({ where: { id: parseInt(id) } });
    res.status(200).json({ message: 'Depense deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = { getDepenses, getDepenseById, createDepense, updateDepense, deleteDepense };