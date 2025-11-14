// import jwt from "jsonwebtoken";

// export const verifyToken = (req, res, next) => {
//   try {
//     const token = req.cookies.token; 

//     if (!token) {
//       return res.status(401).json({status:0, message: "No token provided" });
//     }

//     const decoded = jwt.verify(token, process.env.SECRET);

//     // ✅ Consistent user ID field provide karo
//     req.user = {
//       _id: decoded.id, // ✅ _id mein id assign karo
//       ...decoded
//     };

//     next();
//   } catch (error) {
//     return res.status(403).json({
//       status:0,
//       message: "Invalid or expired token",
//       error: error.message,
//     });
//   }
// };

import jwt from "jsonwebtoken";

export const verifyToken = (req, res, next) => {
  try {
    console.log("🔍 Incoming cookies:", req.cookies); // 👈 check cookies
    const token = req.cookies?.token; 

    if (!token) {
      console.log("❌ No token found in cookies");
      return res.status(401).json({ status: 0, message: "No token provided" });
    }

    const decoded = jwt.verify(token, process.env.SECRET);
    console.log("✅ Token verified:", decoded); // 👈 log decoded token

    req.user = {
      // _id: decoded.id,
       _id: decoded._id,
      ...decoded
    };

    next();
  } catch (error) {
    console.error("❌ Token verification failed:", error.message);
    return res.status(403).json({
      status: 0,
      message: "Invalid or expired token",
      error: error.message,
    });
  }
};
