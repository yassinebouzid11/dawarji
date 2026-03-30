const prisma = require('../config/database');

const getStocks = async (req, res, next) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    const stocks = await prisma.stock.findMany({
      skip: parseInt(skip),
      take: parseInt(limit),
    });

    const total = await prisma.stock.count();

    res.status(200).json({
      stocks,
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

const getStockById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const stock = await prisma.stock.findUnique({
      where: { id: parseInt(id) },
    });

    if (!stock) {
      return res.status(404).json({ message: 'Stock item not found' });
    }

    res.status(200).json(stock);
  } catch (error) {
    next(error);
  }
};

const createStock = async (req, res, next) => {
  try {
    const stock = await prisma.stock.create({ data: req.body });
    res.status(201).json(stock);
  } catch (error) {
    next(error);
  }
};

const updateStock = async (req, res, next) => {
  try {
    const { id } = req.params;
    const stock = await prisma.stock.update({
      where: { id: parseInt(id) },
      data: req.body,
    });
    res.status(200).json(stock);
  } catch (error) {
    next(error);
  }
};

const deleteStock = async (req, res, next) => {
  try {
    const { id } = req.params;
    await prisma.stock.delete({ where: { id: parseInt(id) } });
    res.status(200).json({ message: 'Stock item deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = { getStocks, getStockById, createStock, updateStock, deleteStock };