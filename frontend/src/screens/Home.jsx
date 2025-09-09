import React, { useState, useEffect, useContext } from 'react';
import { UserContext } from '../context/user.context.jsx';
import axios from "../config/axios.js";
import { useNavigate } from 'react-router-dom';

const Home = () => {
    const { user } = useContext(UserContext);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [projectName, setProjectName] = useState(null);
    const [project, setProject] = useState([])


    const navigate = useNavigate();

    function createProject(e) {
        e.preventDefault();
        console.log({ projectName });
        setProjectName('');

        const token = localStorage.getItem('token');

        axios.post('/projects/create', {
            name: projectName,
        }, {

        }).then((res) => {
            console.log(res);
            setIsModalOpen(false);
        }).catch((error) => {
            console.log(error);
        });
    }
    //API for getting all projects list
    useEffect(() => {
        axios.get('/projects/all').then((res) => {

            setProject(res.data.projects)
        }).catch(error => {
            console.log(error)
        })
    }, [])


    return (
        <main className="p-4">
            <div className="projects">
                <button
                    className="project p-4 border border-gray-300 rounded-lg shadow-sm bg-white w-full max-w-sm"

                    onClick={() => setIsModalOpen(true)}
                >
                    New Project
                    <i className="ri-file-add-fill text-xl ml-2"></i>
                </button>
                {project.map((project) => (
                    <div
                        key={project._id}
                        onClick={() => {
                            navigate(`/project`, {
                                state: { project }
                            })
                        }}
                        className="cursor-pointer border border-gray-300 rounded-lg shadow-md p-4 my-2 flex items-center justify-between hover:shadow-lg hover:bg-gray-50 transition-all duration-300"
                    >
                        <span className="text-lg font-medium text-gray-800">{project.name}</span>

                        <div className="flex items-center gap-2 text-sm text-gray-600">
                            <p> <i className="ri-user-3-line text-base"></i>Collaborators:</p>
                            <span>{project.users.length} </span>
                        </div>
                    </div>
                ))}


            </div>

            {/* Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 shadow-md w-full max-w-sm">
                        <h2 className="text-lg font-semibold mb-4">Create New Project</h2>
                        <form onSubmit={createProject}>
                            <input
                                type="text"
                                className="w-full border border-gray-300 rounded px-3 py-2 mb-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                placeholder="Enter project name"
                                value={projectName}
                                onChange={(e) => setProjectName(e.target.value)}
                                required
                            />
                            <div className="flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                                >
                                    Create
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </main>
    );
};

export default Home;

