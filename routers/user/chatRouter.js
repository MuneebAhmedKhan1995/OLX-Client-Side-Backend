import express from 'express';
import { 
  getOrCreateChat, 
  getUserChats, 
  getChatMessages,
  markMessagesAsRead 
} from '../../controller/chatController.js';

const router = express.Router();

router.get('/product/:productId', getOrCreateChat);
router.get('/my-chats', getUserChats);
router.get('/messages/:chatId', getChatMessages);
router.put('/messages/:chatId/read', markMessagesAsRead);

export default router;