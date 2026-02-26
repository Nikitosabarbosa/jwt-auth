import express = require("express");
import jwt = require("jsonwebtoken");

interface UserSchema {
  id: number;
  email: string;
  password: string;
  registrationDate: Date;
}

class User implements UserSchema {
  private static lastId = 0;

  public id: number;
  public email: string;
  public password: string;
  public registrationDate: Date;

  constructor(email: string, password: string) {
    User.validateEmail(email);
    User.validatePassword(password);

    User.lastId++;
    this.id = User.lastId;
    this.email = email.trim().toLowerCase();
    this.password = password;
    this.registrationDate = new Date();
  }

  private static validateEmail(email: string): void {
    if (!email || typeof email !== "string") {
      throw new Error("Email is required");
    }

    const trimmed = email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(trimmed)) {
      throw new Error("Invalid email format");
    }
  }

  private static validatePassword(password: string): void {
    if (!password || typeof password !== "string") {
      throw new Error("Password is required");
    }

    if (password.length < 6) {
      throw new Error("Password must be at least 6 characters long");
    }

    if (!/[A-Z]/.test(password)) {
      throw new Error("Password must contain at least one uppercase letter");
    }

    if (!/[0-9]/.test(password)) {
      throw new Error("Password must contain at least one number");
    }
  }
}

class UserDB {
  private users: User[] = [];

  public add(email: string, password: string): User {
    const normalizedEmail = email.trim().toLowerCase();

    if (this.getByEmail(normalizedEmail)) {
      throw new Error("User with this email already exists");
    }

    const user = new User(normalizedEmail, password);
    this.users.push(user);
    return user;
  }

  public getById(id: number): User {
    if (!Number.isInteger(id) || id <= 0) {
      throw new Error("Invalid id");
    }

    const user = this.users.find((user) => user.id === id);

    if (!user) {
      throw new Error("No user with this id");
    }

    return user;
  }

  public getByEmail(email: string): User | undefined {
    return this.users.find((user) => user.email === email.trim().toLowerCase());
  }

  public getAll(): User[] {
    return [...this.users];
  }

  public delete(id: number): void {
    const index = this.users.findIndex((user) => user.id === id);

    if (index === -1) {
      throw new Error("No user with this id");
    }

    this.users.splice(index, 1);
  }
}

const app = express();
app.use(express.json());

const userDB = new UserDB();

const JWT_SECRET = process.env.JWT_SECRET || "super secret";
const TOKEN_EXPIRES_IN = "1h";

function generateAccessToken(userId: number): string {
  return jwt.sign({ userId }, JWT_SECRET, {
    expiresIn: TOKEN_EXPIRES_IN,
  });
}

function authMiddleware(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({ message: "No token provided" });
  }

  const token = authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ message: "Invalid token format" });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET) as { userId: number };
    (req as any).userId = payload.userId;
    next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
}

app.post("/register", (req, res) => {
  try {
    const { email, password } = req.body;

    const user = userDB.add(email, password);
    const token = generateAccessToken(user.id);

    res.status(201).json({
      accessToken: token,
      userId: user.id,
    });
  } catch (err: any) {
    res.status(400).json({ message: err.message });
  }
});

app.post("/login", (req, res) => {
  try {
    const { email, password } = req.body;

    const user = userDB.getByEmail(email);

    if (!user || user.password !== password) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = generateAccessToken(user.id);

    res.json({
      accessToken: token,
      userId: user.id,
    });
  } catch (err: any) {
    res.status(400).json({ message: err.message });
  }
});

app.post("/verify", authMiddleware, (req, res) => {
  res.json({
    valid: true,
    userId: (req as any).userId,
  });
});

app.listen(3000, () => {
  console.log("server is up");
});
