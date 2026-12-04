const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { User, Role, UserImage } = require("../models");
const Yup = require("yup");
const { Op } = require("sequelize");
const sendEmailVerification = require("../service/email.service");
// const { v4: uuidv4 } = require("uuid");
const { generateVerificationCode } = require("../utils/verificationCode");
const { hashPassword, verifyPassword } = require("../config/encryption");
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{8,}$/;
const OTP_EXPIRATION_MS = 10 * 60 * 1000; // 10 menit
const PASSWORD_RESET_EXPIRES_IN = "15m";

const getResetTokenSecret = () =>
  process.env.RESET_TOKEN_SECRET || process.env.ACCESS_TOKEN;

// Fingerprint hash password saat ini: membuat token reset otomatis hangus
// setelah password diganti (single-use tanpa perlu kolom tambahan di DB).
const passwordFingerprint = (storedHash) =>
  crypto.createHash("sha256").update(String(storedHash)).digest("hex");

const createPasswordResetToken = (user) =>
  jwt.sign(
    {
      sub: user.id,
      purpose: "password_reset",
      pwdFp: passwordFingerprint(user.password),
    },
    getResetTokenSecret(),
    { expiresIn: PASSWORD_RESET_EXPIRES_IN },
  );

const registerValidateModels = Yup.object({
  fullName: Yup.string().required(),
  username: Yup.string().required(),
  email: Yup.string().email().required(),
  password: Yup.string()
    .required("Password is required")
    .matches(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{8,}$/,
      "Password must be at least 8 characters long and include uppercase, lowercase, number, and special character",
    ),

  confirmPassword: Yup.string()
    .required("Confirm password is required")
    .oneOf([Yup.ref("password")], "Passwords do not match"),
  roleId: Yup.string().uuid("Invalid role format").required("Role is required"),
});

module.exports = {
  async register(req, res) {
    /**
      #swagger.tags = ['Auth']
     */
    const { fullName, username, email, password, confirmPassword, roleId } =
      req.body;
    try {
      await registerValidateModels.validate({
        fullName,
        username,
        email,
        password,
        roleId,
        confirmPassword,
      });

      // check existing username and email
      const existingUser = await User.findOne({
        where: {
          [Op.or]: [{ email }, { username }],
        },
      });

      if (existingUser) {
        const field = existingUser.email === email ? "Email" : "Username";
        return res.status(400).json({
          message: `${field} Already Exist`,
          data: null,
        });
      }
      const hashedPassword = await hashPassword(password);
      const verificationCode = generateVerificationCode();
      const verificationCodeCreatedAt = new Date();
      const result = await User.create({
        fullName,
        username,
        email,
        password: hashedPassword,
        roleId,
        verificationCode,
        verificationCodeCreatedAt,
        isVerified: false,
      });
      await sendEmailVerification(email, verificationCode);
      res.status(200).json({
        message:
          "Success Registration! Please check your email for verification code.",
        data: {
          fullName,
          username,
          email,
          roleId,
        },
      });
    } catch (error) {
      console.log("Error validate register: ", error);
      res.status(500).json({
        message: error.message,
        data: null,
      });
    }
  },

  async resendVerificationCode(req, res) {
    /**
     * @swagger
     * components:
     *   schemas:
     *     ResendVerificationCodeRequest:
     *       type: object
     *       required:
     *         - email
     *       properties:
     *         email:
     *           type: string
     *           format: email
     *           example: user@example.com
     */
    try {
      const { email, type } = req.body;

      const user = await User.findOne({ where: { email } });
      if (!user) return res.status(404).json({ message: "User not found" });
      if (type === "verifiedUser") {
        if (user.isVerified)
          return res.status(400).json({ message: "User already verified" });

        const createdAtMs = user.verificationCodeCreatedAt
          ? new Date(user.verificationCodeCreatedAt).getTime()
          : 0;
        const diffInMinutes = (Date.now() - createdAtMs) / (1000 * 60);

        if (createdAtMs && diffInMinutes < 2) {
          const remainingSeconds = Math.ceil((2 - diffInMinutes) * 60);
          return res.status(429).json({
            message: `Please wait ${remainingSeconds} seconds before resending the code.`,
          });
        }

        const code = generateVerificationCode();
        const createdAt = new Date();

        await user.update({
          verificationCode: code,
          verificationCodeCreatedAt: createdAt,
        });

        await sendEmailVerification(email, code);

        res.status(200).json({ message: "Verification code resent!" });
      } else if (type === "forgotPassword") {
        const createdAtMs = user.verificationCodeCreatedAt
          ? new Date(user.verificationCodeCreatedAt).getTime()
          : 0;
        const diffInMinutes = (Date.now() - createdAtMs) / (1000 * 60);

        if (createdAtMs && diffInMinutes < 2) {
          const remainingSeconds = Math.ceil((2 - diffInMinutes) * 60);
          return res.status(429).json({
            message: `Please wait ${remainingSeconds} seconds before resending the code.`,
          });
        }

        const code = generateVerificationCode();
        const createdAt = new Date();

        await user.update({
          verificationCode: code,
          verificationCodeCreatedAt: createdAt,
        });

        await sendEmailVerification(email, code);
        res
          .status(200)
          .json({ message: "Verification code for forget password resent!" });
      } else {
        return res.status(400).json({ message: "Invalid verification type" });
      }
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  },

  async verifyEmail(req, res) {
    /**
     * @swagger
     * components:
     *   schemas:
     *     VerifyEmailRequest:
     *       type: object
     *       required:
     *         - email
     *         - verificationCode
     *       properties:
     *         email:
     *           type: string
     *           format: email
     *           example: user@example.com
     *         verificationCode:
     *           type: string
     *           example: "123456"
     */
    try {
      const { email, verificationCode, type } = req.body;
      const user = await User.findOne({ where: { email } });

      if (!user) {
        return res.status(404).json({ message: "User not found", data: user });
      }

      const createdAtMs = user.verificationCodeCreatedAt
        ? new Date(user.verificationCodeCreatedAt).getTime()
        : 0;

      if (!user.verificationCode || !createdAtMs) {
        return res.status(400).json({ message: "Verification code not found" });
      }

      if (Date.now() - createdAtMs > OTP_EXPIRATION_MS) {
        return res.status(400).json({ message: "Verification code expired" });
      }

      if (!verificationCode) {
        return res.status(400).json({ message: "Verification code is required" });
      }

      if (user.verificationCode !== verificationCode.toString()) {
        return res.status(400).json({ message: "Invalid verification code" });
      }

      if (type === "verifiedUser") {
        user.isVerified = true;
      }

      user.verificationCode = null; // hapus code biar tidak bisa dipakai ulang
      user.verificationCodeCreatedAt = null;
      await user.save();

      if (type === "verifiedUser") {
        return res
          .status(200)
          .json({ message: "Email successfully verified!" });
      }

      if (type === "forgotPassword") {
        // Token singkat yang membuktikan OTP sudah diverifikasi.
        // Wajib dikirim ulang saat mengubah password.
        const resetToken = createPasswordResetToken(user);
        return res.status(200).json({
          message: "Email for forget password successfully verified!",
          resetToken,
          result: {
            id: user?.id,
            fullName: user?.fullName,
            email: user?.email,
          },
        });
      }

      return res.status(400).json({ message: "Invalid verification type" });
    } catch (error) {
      res.status(500).json({ message: "Internal server error" });
    }
  },

  async login(req, res) {
    /**
     * @swagger
     * components:
     *   schemas:
     *     LoginRequest:
     *       type: object
     *       required:
     *         - identifier
     *         - password
     *       properties:
     *         identifier:
     *           type: string
     *           example: "ahmadherkal"
     *         password:
     *           type: string
     *           example: "1234"
     */

    /**
     * @swagger
     * /auth/login:
     *   post:
     *     summary: Login user
     *     tags: [Auth]
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/LoginRequest'
     *     responses:
     *       200:
     *         description: Login successful
     *       400:
     *         description: Bad request
     *       403:
     *         description: Incorrect credentials or unverified
     */

    try {
      const { identifier, password } = req.body;

      if (!identifier || !password) {
        return res.status(400).json({
          message: "Identifier and password are required",
          data: null,
        });
      }

      const INVALID = "Incorrect username/email or password";

      const user = await User.findOne({
        where: { [Op.or]: [{ username: identifier }, { email: identifier }] },
        include: [
          {
            model: UserImage,
            as: "profileImage",
            attributes: ["id", "userId", "imageUrl", "public_id"],
          },
        ],
      });

      if (!user) return res.status(403).json({ message: INVALID, data: null });

      const validPassword = await verifyPassword(password, user.password);
      if (!validPassword)
        return res.status(403).json({ message: INVALID, data: null });

      if (!user.isVerified) {
        return res
          .status(403)
          .json({ message: "User is not verified yet", data: null });
      }

      const role = await Role.findOne({ where: { id: user.roleId } });
      if (!role)
        return res.status(403).json({ message: "Role not found", data: null });

      const payload = {
        UserInfo: {
          id: user.id,
          username: user.username,
          fullName: user.fullName,
          role: role.name,
          profileImage: user.profileImage,
          isVerified: user.isVerified,
        },
      };

      const accessToken = jwt.sign(payload, process.env.ACCESS_TOKEN, {
        expiresIn: "12h",
      });
      const refreshToken = jwt.sign(payload, process.env.REFRESH_TOKEN, {
        expiresIn: "1d",
      });

      res.cookie("jwt", refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "Lax",
        maxAge: 24 * 60 * 60 * 1000,
      });

      return res.status(200).json({
        status: 200,
        message: "Login success",
        results: {
          id: user.id,
          username: user.username,
          fullName: user.fullName,
          email: user.email,
          role: role.name,
          isVerified: user.isVerified,
          profileImage: user.profileImage,
          token: accessToken,
          refreshToken,
        },
      });
    } catch (error) {
      console.error("Login error:", error);
      return res
        .status(500)
        .json({ message: "Internal server error", data: null });
    }
  },

  // async changePassword(req, res) {
  //   try {

  //   } catch (error) {

  //   }
  // },

  // refresh
  async refresh(req, res) {
    /**
     * #swagger.security = [{
     * "bearerAuth": []
     * }]
     **/
    try {
      const cookies = req.cookies;
      if (!cookies?.jwt) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const refreshToken = cookies.jwt;

      // Verifikasi refresh token
      jwt.verify(
        refreshToken,
        process.env.REFRESH_TOKEN,
        async (err, decoded) => {
          if (err) {
            return res.status(403).json({ message: "Forbidden" });
          }

          const foundUser = await User.findOne({
            where: { id: decoded.UserInfo.id },
            include: [
              {
                model: UserImage,
                as: "profileImage",
                attributes: ["id", "userId", "imageUrl", "public_id"],
              },
            ],
          });

          if (!foundUser) {
            console.log("Gagal refresh");
            return res.status(401).json({ message: "Unauthorized" });
          }

          const role = await Role.findOne({
            where: { id: foundUser.roleId },
          });

          // Buat access token baru
          const accessToken = jwt.sign(
            {
              UserInfo: {
                id: foundUser.id,
                username: foundUser.username,
                role: role?.name ?? null,
                profileImage: foundUser.profileImage,
              },
            },
            process.env.ACCESS_TOKEN,
            { expiresIn: "12h" },
          );

          console.log("Cookies:", req.cookies);
          console.log("Decoded refresh:", decoded);
          console.log("Cookies di /auth/refresh:", req.cookies);
          console.log("User found in DB:", foundUser);

          res.status(200).json({
            message: "Success refresh token",
            token: accessToken,
          });
        },
      );
    } catch (error) {
      res.status(500).json({
        message: error.message,
        data: null,
      });
    }
  },

  /**
      #swagger.security = [{
       "bearerAuth": []
       }]
       */
  async me(req, res) {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader && authHeader.split(" ")[1];
      if (!token) return res.sendStatus(401);

      const decoded = jwt.verify(token, process.env.ACCESS_TOKEN);

      const user = await User.findOne({
        where: { username: decoded.UserInfo.username },
        attributes: { exclude: ["password"] },
      });

      if (!user) return res.sendStatus(404);

      res.status(200).json(user);
    } catch (error) {
      res.status(400).json({ message: error.message });
    }
  },

  async logout(req, res) {
    try {
      const cookies = req.cookies;

      if (!cookies?.jwt) {
        return res.sendStatus(204); // No content, no cookie to clear
      }

      // Kalau ada cookie, decode dan log user
      const decoded = jwt.decode(cookies.jwt);
      console.log("User logout:", decoded?.UserInfo?.username);

      // Clear cookie
      res.clearCookie("jwt", {
        httpOnly: true,
        sameSite: "None",
        secure: false,
      });
      console.log("Logout success, cookie cleared ==================");
      return res.status(200).json({
        message: "Logout success, cookie cleared",
      });
    } catch (error) {
      res.status(400).json({
        message: error.message,
      });
    }
  },

  async forgotPassword(req, res) {
    const { password, confirmPassword, token } = req.body;
    try {
      if (!token) {
        return res.status(401).json({
          message: "Reset token is required. Please verify your OTP first.",
        });
      }

      let decoded;
      try {
        decoded = jwt.verify(token, getResetTokenSecret());
      } catch {
        return res.status(401).json({
          message: "Invalid or expired reset token.",
        });
      }

      if (decoded?.purpose !== "password_reset" || !decoded?.sub) {
        return res.status(401).json({ message: "Invalid reset token." });
      }

      const user = await User.findOne({ where: { id: decoded.sub } });
      if (!user)
        return res.status(404).json({
          message: "Not Found",
        });

      // Token hangus otomatis jika password sudah pernah diganti.
      if (decoded.pwdFp !== passwordFingerprint(user.password)) {
        return res.status(401).json({
          message: "Reset token already used or no longer valid.",
        });
      }

      if (password !== confirmPassword)
        return res.status(400).json({
          message: "Password not match!.",
        });

      if (!PASSWORD_REGEX.test(password || ""))
        return res.status(400).json({
          message:
            "Password must be at least 8 characters and include uppercase, lowercase, number, and symbol.",
        });

      const hashedPassword = await hashPassword(password);
      await User.update({ password: hashedPassword }, { where: { id: user.id } });

      res.status(200).json({
        message: "Success Update Password!.",
        data: {
          fullName: user?.fullName,
          username: user?.username,
          email: user?.email,
          roleId: user?.roleId,
        },
      });
    } catch (error) {
      res.status(500).json({
        status: 500,
        message: error.message || "Internal server error",
        data: [],
      });
    }
  },
};
