const userModel = require("../models/user.model")
const bcrypt = require("bcryptjs")
const jwt = require("jsonwebtoken")
const redis = require("../db/redis")

async function registerUser(req, res) {
    try {

        const { username, email, password, fullName: { firstName, lastName }, role } = req.body;

        const isUserAlreadyExists = await userModel.findOne({
            $or: [
                { username },
                { email },
            ]
        })

        if (isUserAlreadyExists) {
            return res.status(409).json({
                message: "username or email already exists",
            })
        }

        const hash = await bcrypt.hash(password, 10)

        const user = await userModel.create({
            username,
            email,
            password: hash,
            fullName: { firstName, lastName },
            role: role || "user"
        })

        res.status(201).json({
            message: "User registered successfully",
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                fullName: user.fullName,
                role: user.role
            }
        })

    } catch (error) {
        console.error("error in registerUser", error);
        res.status(500).json({ message: "Internal server error" })
    }
}

async function loginUser(req, res,) {
    try {

        const { username, email, password } = req.body;

        //find user with password selected
        const user = await userModel.findOne({
            $or: [
                { email },
                { username },
            ]
        }).select('+password')

        if (!user) {
            return res.status(401).json({
                message: "Invalid credentials",
            })
        }

        const isMatch = await bcrypt.compare(password, user.password || "")

        if (!isMatch) {
            return res.status(401).json({ message: "Invalid credentials" })
        }

        const token = jwt.sign({
            id: user._id,
            username: user.username,
            email: user.email,
            role: user.role,
        }, process.env.JWT_SECRET, { expiresIn: '1d' });

        res.cookie('token', token, {
            httpOnly: true,
            secure: true,
            maxAge: 24 * 60 * 60 * 1000,
        })

        return res.status(200).json({
            message: "LoggedIn successfully",
            user: {
                id: user._id,
                user: user.username,
                email: user.email,
                fullName: user.fullName,
                role: user.role,
                address: user.address,
            }
        })

    } catch (error) {
        console.error("Error in loginUser", error);
        return res.status(500).json({
            message: "Internal server error",
        })
    }
}

async function getCurrentUser(req, res) {
    return res.status(200).json({
        message: "Current user fetched successfully",
        user: req.user
    })
}

async function logoutUser(req, res) {

    const token = req.cookies.token;

    if (token) {
        await redis.set(`blacklist:${token}`, 'true', 'EX', 24 * 60 * 60);
    }

    res.clearCookie("token", {
        httpOnly: true,
        secure: true,
    })

    return res.status(200).json({
        message: "Logged out successfully",
    })
}

async function getUserAddresses(req, res) {

    const id = req.user.id;

    const user = await userModel.findById(id).select('addresses');

    if (!user) {
        return res.status(404).json({ message: "User not found" });
    }

    return res.status(200).json({
        message: "User addresses fetched successfully",
        addresses: user.addresses
    })
}

async function addUserAddress(req, res) {
    const id = req.user.id;

    const { street, city, state, picode, country, isDefault } = req.body;

    const user = await userModel.findOneAndUpdate({ _id: id }, {
        $push: {
            addresses: {
                street,
                city,
                state,
                pincode,
                country,
                isDefault
            }
        }
    }, { new: true })

    if (!user) {
        return res.status(404).json({ message: "User not found" })
    }

    res.status(201).json({
        message: "Address added successfully",
        address: user.addresses[user.addresses.length - 1]
    })

}

async function deleteUserAddress(req, res) {

    const id = req.user.id;
    const { addressId } = req.params;

    const isAddressExists = await userModel.findOne({ _id: id, 'address_id': addressId })

    if (!isAddressExists) {
        return res.status(404).json({ message: "Address not found!" })
    }

    const user = await userModel.findOneAndUpdate({ _id: id }, {
        $pull: {
            addresses: { _id: addressId }
        }
    }, { new: true })

    if (!user) {
        return res.status(404).json({ message: "User not found" })
    }

    const addressExists = user.address.some(addr => addr._id.toString() === addressId);

    if (addressExists) {
        return res.status(500).json({
            message: "Failed to delete address"
        })
    }


    res.status(200).json({
        message: "Address deleted successfully",
        addresses: user.addresses
    })
}

module.exports = {
    registerUser,
    loginUser,
    getCurrentUser,
    logoutUser,
    getUserAddresses,
    addUserAddress,
    deleteUserAddress,
}