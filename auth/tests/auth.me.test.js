const jwt = require("jsonwebtoken")
const mongoose = require("mongoose")
const { MongoMemoryServer } = require("mongodb-memory-server")
const request = require("supertest")
const app = require("../src/app")
const userModel = require("../src/models/user.model")

let mongoServer
const originalJwtSecret = process.env.JWT_SECRET

beforeAll(async () => {
    process.env.JWT_SECRET = "test-jwt-secret"
    mongoServer = await MongoMemoryServer.create({ binary: { version: "7.0.14" } })
    await mongoose.connect(mongoServer.getUri())
    await userModel.init()
}, 60000)

afterAll(async () => {
    await mongoose.disconnect()
    await mongoServer.stop()

    if (originalJwtSecret === undefined) {
        delete process.env.JWT_SECRET
    } else {
        process.env.JWT_SECRET = originalJwtSecret
    }
})

beforeEach(async () => {
    await userModel.deleteMany({})
})

describe("GET /api/auth/me", () => {
    async function createUser() {
        return userModel.create({
            username: "testuser",
            email: "test@example.com",
            password: "already-hashed",
            fullName: {
                firstName: "Test",
                lastName: "User",
            },
        })
    }

    it("returns the authenticated user's profile without their password", async () => {
        const user = await createUser()
        const token = jwt.sign(
            {
                id: user.id,
                username: user.username,
                email: user.email,
                role: user.role,
            },
            process.env.JWT_SECRET,
        )

        const response = await request(app)
            .get("/api/auth/me")
            .set("Cookie", `token=${token}`)

        expect(response.status).toBe(200)
        expect(response.body.user).toMatchObject({
            id: user.id,
            username: user.username,
            email: user.email,
            fullName: user.fullName.toObject(),
            role: user.role,
        })
        expect(response.body.user.password).toBeUndefined()
    })

    it("rejects a request without an authentication cookie", async () => {
        const response = await request(app).get("/api/auth/me")

        expect(response.status).toBe(401)
        expect(response.body.message).toBe("Unauthorized")
    })

    it("rejects an invalid authentication token", async () => {
        const response = await request(app)
            .get("/api/auth/me")
            .set("Cookie", "token=invalid-token")

        expect(response.status).toBe(401)
        expect(response.body.message).toBe("Unauthorized")
    })
})
