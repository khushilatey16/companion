import mongoose from 'mongoose';
import projectModel from '../models/project.model.js';


export const createProject = async ({
    name, userId
}) => {
    if (!name) {
        throw new Error('Name is required')

    }
    if (!userId) {
        throw new Error('User is required')
    }

    let project;
    try {
        project = await projectModel.create({
            name,
            users: [userId]
        });
    } catch (error) {
        if (error.code === 11000) {
            throw new Error('Project name already exist')
        }
        throw error;
    }

    return project;

}

export const getAllProjectByUserId = async ({ userId }) => {
    if (!userId) {
        throw new Error('UserId is required')
    }

    const allUserProjects = await projectModel.find({
        users: userId
    })
    return allUserProjects
}


export const addUserToProject = async ({ projectId, users, userId }) => {
    if (!projectId) throw new Error("projectId is required");
    if (!mongoose.Types.ObjectId.isValid(projectId)) throw new Error("Invalid projectId");

    if (!users || !Array.isArray(users) || users.some(uid => !mongoose.Types.ObjectId.isValid(uid))) {
        throw new Error("Invalid userId(s) in users array");
    }

    if (!mongoose.Types.ObjectId.isValid(userId)) throw new Error("Invalid userId");

    const project = await projectModel.findById(projectId);
    if (!project) throw new Error("Project not found");

    // ✅ Allow creator or existing member to add collaborators
    const isAllowed = project.users.includes(userId) || project.createdBy?.toString() === userId;
    if (!isAllowed) {
        throw new Error("You are not authorized to add collaborators.");
    }

    // ✅ Add unique users
    const updatedProject = await projectModel.findByIdAndUpdate(
        projectId,
        { $addToSet: { users: { $each: users } } },
        { new: true }
    );

    return updatedProject;
};


export const getProjectById = async ({ projectId }) => {
    if (!projectId) {
        throw new Error("projectId is required")
    }
    if (!mongoose.Types.ObjectId.isValid(projectId)) {
        throw new Error("Invalid projectId")
    }
    const project = await projectModel.findOne({
        _id: projectId
    }).populate('users', 'email')

    return project;
};

export const updateFileTree = async ({ projectId, fileTree }) => {
    if (!projectId) {
        throw new Error("projectId is required")
    }
    if (!mongoose.Types.ObjectId.isValid(projectId)) {
        throw new Error("Invalid projectId")
    }
    if (!fileTree) {
        throw new Error("fileTree is required")
    }
    const project = await projectModel.findOneAndUpdate({
        _id: projectId
    }, {
        fileTree
    }, {
        new: true
    })
    return project;


}