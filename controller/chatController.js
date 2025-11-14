import { client } from '../dbConfig.js';
import { ObjectId } from 'mongodb';

const myDB = client.db("OLX");
const Chats = myDB.collection("chats");
const Messages = myDB.collection("messages");
const Users = myDB.collection("users");
const Products = myDB.collection("products");

// ✅ Chat shuru karo ya existing chat get karo
export const getOrCreateChat = async (req, res) => {
  try {
    const { productId } = req.params;
    const buyerId = req.user._id;

    // Product check karo
    const product = await Products.findOne({ 
      _id: new ObjectId(productId), 
      status: true, 
      isDeleted: false 
    });

    if (!product) {
      return res.status(404).json({
        status: 0,
        message: "Product not found"
      });
    }

    // Agar buyer hi seller hai to error
    if (product.postedBy.toString() === buyerId) {
      return res.status(400).json({
        status: 0,
        message: "You cannot chat with yourself"
      });
    }

    // Pehle se chat hai ya nahi check karo
    let chat = await Chats.findOne({
      productId: new ObjectId(productId),
      buyerId: new ObjectId(buyerId),
      sellerId: new ObjectId(product.postedBy)
    });

    // Agar chat nahi hai to naya banayo
    if (!chat) {
      const newChat = {
        productId: new ObjectId(productId),
        buyerId: new ObjectId(buyerId),
        sellerId: new ObjectId(product.postedBy),
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const result = await Chats.insertOne(newChat);
      chat = { _id: result.insertedId, ...newChat };
    }

    // Chat details ke saath user information bhi get karo
    const chatWithDetails = await Chats.aggregate([
      { $match: { _id: chat._id } },
      {
        $lookup: {
          from: "users",
          localField: "buyerId",
          foreignField: "_id",
          as: "buyer"
        }
      },
      {
        $lookup: {
          from: "users",
          localField: "sellerId",
          foreignField: "_id",
          as: "seller"
        }
      },
      {
        $lookup: {
          from: "products",
          localField: "productId",
          foreignField: "_id",
          as: "product"
        }
      },
      {
        $unwind: "$buyer"
      },
      {
        $unwind: "$seller"
      },
      {
        $unwind: "$product"
      },
      {
        $project: {
          "buyer.password": 0,
          "seller.password": 0,
          "product.postedBy": 0
        }
      }
    ]).toArray();

    return res.status(200).json({
      status: 1,
      message: "Chat found/created successfully",
      data: chatWithDetails[0]
    });

  } catch (error) {
    return res.status(500).json({
      status: 0,
      message: error.message
    });
  }
};

// ✅ User ke saare chats get karo
export const getUserChats = async (req, res) => {
  try {
    const userId = new ObjectId(req.user._id);
    console.log("👤 Authenticated user:", req.user);

    const userChats = await Chats.aggregate([
      {
        $match: {
          $or: [
            { buyerId: userId },
            { sellerId: userId }
          ]
        }
      },
      {
        $lookup: {
          from: "users",
          localField: "buyerId",
          foreignField: "_id",
          as: "buyer"
        }
      },
      {
        $lookup: {
          from: "users",
          localField: "sellerId",
          foreignField: "_id",
          as: "seller"
        }
      },
      {
        $lookup: {
          from: "products",
          localField: "productId",
          foreignField: "_id",
          as: "product"
        }
      },
      {
        $lookup: {
          from: "messages",
          let: { chatId: "$_id" },
          pipeline: [
            { $match: { $expr: { $eq: ["$chatId", "$$chatId"] } } },
            { $sort: { createdAt: -1 } },
            { $limit: 1 }
          ],
          as: "lastMessage"
        }
      },
      {
        $unwind: "$buyer"
      },
      {
        $unwind: "$seller"
      },
      {
        $unwind: "$product"
      },
      {
        $unwind: {
          path: "$lastMessage",
          preserveNullAndEmptyArrays: true
        }
      },
      {
        $project: {
          "buyer.password": 0,
          "seller.password": 0,
          "product.postedBy": 0
        }
      },
      {
        $sort: { updatedAt: -1 }
      }
    ]).toArray();

    return res.status(200).json({
      status: 1,
      message: "Chats fetched successfully",
      data: userChats
    });

  } catch (error) {
    return res.status(500).json({
      status: 0,
      message: error.message
    });
  }
};

// ✅ Chat ke messages get karo
export const getChatMessages = async (req, res) => {
  try {
    const { chatId } = req.params;
    const userId = new ObjectId(req.user._id);

    // Check karo ki user is chat ka part hai ya nahi
    const chat = await Chats.findOne({
      _id: new ObjectId(chatId),
      $or: [
        { buyerId: userId },
        { sellerId: userId }
      ]
    });

    if (!chat) {
      return res.status(403).json({
        status: 0,
        message: "Access denied to this chat"
      });
    }

    const messages = await Messages.aggregate([
      { 
        $match: { 
          chatId: new ObjectId(chatId) 
        } 
      },
      {
        $lookup: {
          from: "users",
          localField: "senderId",
          foreignField: "_id",
          as: "sender"
        }
      },
      {
        $unwind: "$sender"
      },
      {
        $project: {
          "sender.password": 0
        }
      },
      {
        $sort: { createdAt: 1 }
      }
    ]).toArray();

    return res.status(200).json({
      status: 1,
      message: "Messages fetched successfully",
      data: messages
    });

  } catch (error) {
    return res.status(500).json({
      status: 0,
      message: error.message
    });
  }
};

// ✅ Mark messages as read
export const markMessagesAsRead = async (req, res) => {
  try {
    const { chatId } = req.params;
    const userId = new ObjectId(req.user._id);

    // Update messages as read
    await Messages.updateMany(
      { 
        chatId: new ObjectId(chatId),
        senderId: { $ne: userId }, // Dusre user ki messages
        read: false
      },
      { $set: { read: true, readAt: new Date() } }
    );

    return res.status(200).json({
      status: 1,
      message: "Messages marked as read"
    });

  } catch (error) {
    return res.status(500).json({
      status: 0,
      message: error.message
    });
  }
};