import AuthRoutes from './routers/user/authRouter.js';
import productRoutes from './routers/user/productRouter.js';
import userRoutes from './routers/user/userRouter.js';
import AdminRoutes from './routers/admin/adminRouter.js';
import chatRoutes from './routers/user/chatRouter.js';
import express from 'express';
import { client } from './dbConfig.js';
import { Server } from "socket.io";
import { createServer } from 'node:http';
import { ObjectId } from 'mongodb';
import dotenv from 'dotenv';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import { verifyToken } from './middleware/verifyToken.js';
import path from 'path';

dotenv.config();

// Database collections
const myDB = client.db("OLX");
const Chats = myDB.collection("chats");
const Messages = myDB.collection("messages");
const Users = myDB.collection("users");

try {
    await client.connect();
    console.log("✅ Connected to MongoDB");
} catch (error) {
    console.error("❌ Connection error:", error);
    process.exit(1);
}

const app = express();
const server = createServer(app);
const io = new Server(server, {
    cors: {
        origin: ['https://olx-client-side-frontend.vercel.app','http://localhost:5173','http://localhost:5174'], 
        methods: ['GET', 'POST'],
        credentials: true
    }
});

const port = process.env.PORT || 5000;

app.use(
    cors({
        origin: ["https://olx-client-side-frontend.vercel.app",'http://localhost:5173','http://localhost:5174'],
        credentials: true,
    })
);

app.use(express.json());
app.use(cookieParser());

app.use(AuthRoutes);
app.use(productRoutes);
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

// ✅ Protected routes (with authentication)
app.use(verifyToken); 
app.use(userRoutes);
app.use(AdminRoutes);
app.use('/api/chat', chatRoutes);

// ✅ Socket.io Connection Handling
io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    // User ko specific room mein join karwana
    socket.on('join_chat', (chatId) => {
        socket.join(chatId);
        console.log(`User ${socket.id} joined chat: ${chatId}`);
    });

    // Message receive karna
    socket.on('send_message', async (data) => {
        try {
            const { chatId, senderId, message } = data;

            // Naya message database mein save karo
            const newMessage = {
                chatId: new ObjectId(chatId),
                senderId: new ObjectId(senderId),
                message: message,
                createdAt: new Date(),
                read: false
            };

            const result = await Messages.insertOne(newMessage);

            // Chat update karo
            await Chats.updateOne(
                { _id: new ObjectId(chatId) },
                { $set: { updatedAt: new Date() } }
            );

            // Message ko populate karo sender details ke saath
            const populatedMessage = await Messages.aggregate([
                { $match: { _id: result.insertedId } },
                {
                    $lookup: {
                        from: "users",
                        localField: "senderId",
                        foreignField: "_id",
                        as: "sender"
                    }
                },
                { $unwind: "$sender" },
                {
                    $project: {
                        "sender.password": 0
                    }
                }
            ]).toArray();

            // Sabhi users ko real-time message bhejo jo is chat room mein hain
            io.to(chatId).emit('receive_message', {
                status: 1,
                message: "New message received",
                data: populatedMessage[0]
            });

            console.log(`Message sent to chat ${chatId}: ${message}`);

        } catch (error) {
            console.error('Error sending message:', error);
            socket.emit('message_error', {
                status: 0,
                message: error.message
            });
        }
    });

    // User disconnect hone par
    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
    });

    // Typing indicator
    socket.on('typing_start', (data) => {
        socket.to(data.chatId).emit('user_typing', {
            userId: data.userId,
            typing: true
        });
    });

    socket.on('typing_stop', (data) => {
        socket.to(data.chatId).emit('user_typing', {
            userId: data.userId,
            typing: false
        });
    });

    // Old event handler for compatibility
    socket.on('sendMessage', (response) => {
        console.log('Old message: ' + response.message);
    });
});

server.listen(port, () => {
    console.log("Server running at http://localhost:5000");
});