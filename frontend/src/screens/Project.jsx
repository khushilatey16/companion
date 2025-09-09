import React, { useState, useEffect, useContext, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import axios from '../config/axios';
import { initializeSocket, receiveMessage, sendMessage } from '../config/socket.js';
import { UserContext } from '../context/user.context.jsx';
import Markdown from 'markdown-to-jsx';

const Project = () => {
    const location = useLocation();
    const [isSidePanelOpen, setIsSidePanelOpen] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedUserId, setSelectedUserId] = useState(new Set());
    const [project, setProject] = useState(location.state.project);
    const { user } = useContext(UserContext);

    const [message, setMessage] = useState('');
    const [messages, setMessages] = useState([]);
    const [users, setUsers] = useState([]);
    const [onlineUsers, setOnlineUsers] = useState(new Set());
    const messageBox = useRef();
    const [fileTree, setFileTree] = useState({});

    const [currentFile, setCurrentFile] = useState(null);
    const [openFiles, setOpenFiles] = useState([]);

    // WebContainer specific state
    const [webcontainerInstance, setWebcontainerInstance] = useState(null);
    const [isContainerReady, setIsContainerReady] = useState(false);
    const [terminalOutput, setTerminalOutput] = useState('');
    const [isRunning, setIsRunning] = useState(false);
    const [previewUrl, setPreviewUrl] = useState('');
    const terminalRef = useRef();

    // Socket connection state
    const [socket, setSocket] = useState(null);
    const [isConnected, setIsConnected] = useState(false);

    // Save state management
    const [isSaving, setIsSaving] = useState(false);
    const [lastSaved, setLastSaved] = useState(null);
    const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

    // Generate unique storage key for this project's chat
    const getChatStorageKey = () => `project_chat_${project._id}`;

    // Load chat messages from localStorage on component mount
    useEffect(() => {
        const savedMessages = localStorage.getItem(getChatStorageKey());
        if (savedMessages) {
            try {
                const parsedMessages = JSON.parse(savedMessages);
                setMessages(parsedMessages);
            } catch (error) {
                console.error('Error loading chat messages from localStorage:', error);
                setMessages([]);
            }
        }
    }, [project._id]);

    // Save chat messages to localStorage whenever messages change
    useEffect(() => {
        if (messages.length > 0) {
            try {
                localStorage.setItem(getChatStorageKey(), JSON.stringify(messages));
            } catch (error) {
                console.error('Error saving chat messages to localStorage:', error);
            }
        }
    }, [messages, project._id]);

    // Load file tree from backend on component mount
    useEffect(() => {
        const loadProjectData = async () => {
            try {
                const response = await axios.get(`/projects/get-project/${location.state.project._id}`);
                setProject(response.data.project);

                // Load file tree from backend if it exists
                if (response.data.project.fileTree) {
                    setFileTree(response.data.project.fileTree);

                    // Auto-select first file if available
                    const files = Object.keys(response.data.project.fileTree);
                    if (files.length > 0 && !currentFile) {
                        setCurrentFile(files[0]);
                        setOpenFiles([files[0]]);
                    }
                }
            } catch (error) {
                console.error('Error loading project:', error);
            }
        };

        loadProjectData();
    }, []);

    const handleUserSelect = (id) => {
        const updatedSet = new Set(selectedUserId);
        updatedSet.has(id) ? updatedSet.delete(id) : updatedSet.add(id);
        setSelectedUserId(updatedSet);
    };

    // Initialize WebContainer
    useEffect(() => {
        const initWebContainer = async () => {
            try {
                setTerminalOutput('Initializing WebContainer...\n');

                // For demo purposes, we'll simulate WebContainer initialization
                // In production, you would use: const webcontainer = await WebContainer.boot();
                setTimeout(() => {
                    setIsContainerReady(true);
                    setTerminalOutput(prev => prev + 'WebContainer ready!\n');
                    setTerminalOutput(prev => prev + 'AI-generated code will be executed here.\n\n');
                }, 2000);

                // Mock WebContainer instance
                const mockContainer = {
                    mount: async (files) => {
                        setTerminalOutput(prev => prev + `✅ Mounted ${Object.keys(files).length} files from AI\n`);
                    },
                    spawn: async (command, args) => {
                        const fullCommand = `${command} ${args.join(' ')}`;
                        setTerminalOutput(prev => prev + `$ ${fullCommand}\n`);

                        return new Promise((resolve) => {
                            setTimeout(() => {
                                if (fullCommand.includes('npm install')) {
                                    setTerminalOutput(prev => prev + '📦 Installing dependencies...\n');
                                    setTerminalOutput(prev => prev + 'added packages from AI-generated package.json\n');
                                    setPreviewUrl('http://localhost:3000');
                                } else if (fullCommand.includes('npm start') || fullCommand.includes('npm run dev')) {
                                    setTerminalOutput(prev => prev + '🚀 Starting AI-generated application...\n');
                                    setTerminalOutput(prev => prev + 'Server running at http://localhost:3000\n');
                                    setPreviewUrl('http://localhost:3000');
                                } else if (fullCommand.includes('npm run build')) {
                                    setTerminalOutput(prev => prev + '🔨 Building AI-generated project...\n');
                                    setTerminalOutput(prev => prev + 'Build complete!\n');
                                } else {
                                    setTerminalOutput(prev => prev + 'Command executed on AI code\n');
                                }
                                setTerminalOutput(prev => prev + '\n');
                                resolve({ exit: Promise.resolve(0) });
                            }, 1500);
                        });
                    }
                };

                setWebcontainerInstance(mockContainer);
            } catch (error) {
                console.error('Failed to initialize WebContainer:', error);
                setTerminalOutput('❌ Failed to initialize WebContainer\n');
            }
        };

        initWebContainer();
    }, []);

    // Enhanced save file tree function with better UX
    const saveFileTree = async (ft) => {
        if (isSaving) return; // Prevent multiple saves

        setIsSaving(true);
        try {
            const response = await axios.put('/projects/update-file-tree', {
                projectId: project._id,
                fileTree: ft
            });

            console.log('Files saved successfully:', response.data);
            setLastSaved(new Date());
            setHasUnsavedChanges(false);

            // Show success feedback in terminal
            setTerminalOutput(prev => prev + `💾 Project files saved successfully at ${new Date().toLocaleTimeString()}\n`);

        } catch (error) {
            console.error('Error saving files:', error);
            setTerminalOutput(prev => prev + `❌ Error saving files: ${error.message}\n`);
        } finally {
            setIsSaving(false);
        }
    };

    // Auto-save function (optional)
    const autoSave = () => {
        if (hasUnsavedChanges && Object.keys(fileTree).length > 0) {
            saveFileTree(fileTree);
        }
    };

    // Initialize Socket.IO connection
    useEffect(() => {
        if (project._id && user?.user?.email) {
            console.log('Initializing socket for project:', project._id);

            const socketInstance = initializeSocket(project._id);
            setSocket(socketInstance);

            // Handle connection events
            socketInstance.on('connect', () => {
                console.log('Connected to server');
                setIsConnected(true);

                // Join project room and announce presence
                socketInstance.emit('join-project', {
                    projectId: project._id,
                    user: {
                        _id: user.user._id,
                        email: user.user.email,
                        name: user.user.name || user.user.email
                    }
                });
            });

            socketInstance.on('disconnect', () => {
                console.log('Disconnected from server');
                setIsConnected(false);
            });

            socketInstance.on('connect_error', (error) => {
                console.error('Connection error:', error);
                setIsConnected(false);
            });

            // Handle user presence events - only show in chat, don't store on backend
            socketInstance.on('user-joined', (userData) => {
                console.log('User joined:', userData);
                setOnlineUsers(prev => new Set([...prev, userData.user._id]));
                appendMessage({
                    message: `${userData.user.email} joined the project`,
                    user: { _id: 'system', email: 'System' },
                    type: 'system',
                    timestamp: new Date().toISOString()
                }, 'system');
            });

            socketInstance.on('user-left', (userData) => {
                console.log('User left:', userData);
                setOnlineUsers(prev => {
                    const newSet = new Set(prev);
                    newSet.delete(userData.user._id);
                    return newSet;
                });
                appendMessage({
                    message: `${userData.user.email} left the project`,
                    user: { _id: 'system', email: 'System' },
                    type: 'system',
                    timestamp: new Date().toISOString()
                }, 'system');
            });

            socketInstance.on('users-in-room', (usersData) => {
                console.log('Users in room:', usersData);
                setOnlineUsers(new Set(usersData.map(u => u._id)));
            });

            // Listen for project messages - only handle file tree updates and live chat
            receiveMessage('project-message', (data) => {
                console.log('Received message:', data);

                // Prevent echoing own messages
                if (data.user?._id === user?.user?._id && data.type !== 'ai') {
                    return;
                }

                // Handle different types of messages
                if (data.fileTree) {
                    // File tree update from collaborator
                    setFileTree(data.fileTree);
                    setHasUnsavedChanges(true);
                    setTerminalOutput(prev => prev + `👥 ${data.sender} updated code files\n`);

                    // Auto-select first file if none selected
                    const files = Object.keys(data.fileTree);
                    if (files.length > 0 && !currentFile) {
                        setCurrentFile(files[0]);
                        setOpenFiles([files[0]]);
                    }
                } else if (data.message) {
                    // Regular chat message or AI response - only store locally
                    let processedMessage = data;

                    // Handle AI responses that might contain file structure
                    if (data.user?._id === 'ai' || data.type === 'ai') {
                        try {
                            // Check if message contains JSON with file structure
                            if (data.message.includes('```json') || data.message.includes('"fileTree"')) {
                                // Extract JSON from markdown code blocks if present
                                const jsonMatch = data.message.match(/```json\n([\s\S]*?)\n```/) ||
                                    data.message.match(/```\n([\s\S]*?)\n```/) ||
                                    [null, data.message];

                                if (jsonMatch && jsonMatch[1]) {
                                    try {
                                        const aiResponse = JSON.parse(jsonMatch[1]);

                                        // Check if AI response contains file tree
                                        if (aiResponse.fileTree) {
                                            setFileTree(aiResponse.fileTree);
                                            setHasUnsavedChanges(true);
                                            setTerminalOutput(prev => prev + `🤖 AI generated new code files!\n`);

                                            // Auto-select first file if none selected
                                            const files = Object.keys(aiResponse.fileTree);
                                            if (files.length > 0 && !currentFile) {
                                                setCurrentFile(files[0]);
                                                setOpenFiles([files[0]]);
                                            }
                                        }

                                        // Update the message to show just the text part
                                        processedMessage = {
                                            ...data,
                                            message: aiResponse.explanation || aiResponse.text || data.message,
                                            timestamp: data.timestamp || new Date().toISOString()
                                        };
                                    } catch (e) {
                                        console.log('Could not parse AI JSON response');
                                    }
                                }
                            }
                        } catch (e) {
                            // If not JSON, use as is
                            console.log('AI message is not JSON, using as text');
                        }
                    }

                    // Add timestamp if not present
                    if (!processedMessage.timestamp) {
                        processedMessage.timestamp = new Date().toISOString();
                    }

                    appendMessage(processedMessage, 'incoming');
                }
            });

            // Listen for file changes from other users
            socketInstance.on('file-changed', (data) => {
                if (data.user?._id !== user?.user?._id) {
                    setFileTree(prev => ({
                        ...prev,
                        [data.filename]: { content: data.content }
                    }));
                    setHasUnsavedChanges(true);
                    setTerminalOutput(prev => prev + `📝 ${data.user.email} modified ${data.filename}\n`);
                }
            });

            // Listen for cursor/selection updates (for collaborative editing)
            socketInstance.on('cursor-update', (data) => {
                // Handle cursor position updates from other users
                console.log('Cursor update from:', data.user.email, 'at', data.position);
                // You can implement cursor highlighting here
            });

            // Cleanup on unmount
            return () => {
                if (socketInstance) {
                    socketInstance.emit('leave-project', {
                        projectId: project._id,
                        user: {
                            _id: user.user._id,
                            email: user.user.email
                        }
                    });
                    socketInstance.disconnect();
                }
            };
        }
    }, [project._id, user?.user?.email, user?.user?._id]);

    // Sync AI-generated file tree with WebContainer whenever fileTree changes
    useEffect(() => {
        if (webcontainerInstance && isContainerReady && Object.keys(fileTree).length > 0) {
            syncFilesToContainer();
        }
    }, [fileTree, webcontainerInstance, isContainerReady]);

    // Load users
    useEffect(() => {
        axios.get('/users/all')
            .then(res => setUsers(res.data.users))
            .catch(error => console.error('Error loading users:', error));
    }, []);

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    // Auto-save every 30 seconds if there are unsaved changes
    useEffect(() => {
        const interval = setInterval(autoSave, 30000);
        return () => clearInterval(interval);
    }, [hasUnsavedChanges, fileTree]);

    // Clear chat function - only clears frontend storage
    const clearChat = () => {
        if (window.confirm('Are you sure you want to clear the chat history? This action cannot be undone.')) {
            setMessages([]);
            localStorage.removeItem(getChatStorageKey());
        }
    };

    const syncFilesToContainer = async () => {
        if (!webcontainerInstance) return;

        try {
            const files = {};
            Object.keys(fileTree).forEach(filename => {
                if (fileTree[filename]?.content) {
                    files[filename] = {
                        file: {
                            contents: fileTree[filename].content
                        }
                    };
                }
            });

            await webcontainerInstance.mount(files);
            setTerminalOutput(prev => prev + `🤖 AI code synced to WebContainer\n`);
        } catch (error) {
            console.error('Error syncing AI files to container:', error);
            setTerminalOutput(prev => prev + `❌ Error syncing AI files: ${error.message}\n`);
        }
    };

    const runCommand = async (command) => {
        if (!webcontainerInstance) {
            setTerminalOutput(prev => prev + 'WebContainer not ready\n');
            return;
        }

        setIsRunning(true);
        setTerminalOutput(prev => prev + `🤖 Running command on AI-generated code...\n`);

        try {
            const process = await webcontainerInstance.spawn('sh', ['-c', command]);
            await process.exit;
        } catch (error) {
            setTerminalOutput(prev => prev + `Error: ${error.message}\n`);
        } finally {
            setIsRunning(false);
            if (terminalRef.current) {
                terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
            }
        }
    };

    const installDependencies = () => {
        runCommand('npm install');
    };

    const startDevelopmentServer = () => {
        runCommand('npm start');
    };

    const buildProject = () => {
        runCommand('npm run build');
    };

    const clearTerminal = () => {
        setTerminalOutput('');
    };

    const handleAddCollaborator = () => {
        const ids = Array.from(selectedUserId);
        setIsModalOpen(false);
        axios.put("/projects/add-user", {
            projectId: location.state.project._id,
            users: ids
        }).then(res => {
            console.log('Collaborators added successfully');
            setIsModalOpen(false);
            setSelectedUserId(new Set());
            // Refresh project data to show new collaborators
            axios.get(`/projects/get-project/${location.state.project._id}`)
                .then(res => setProject(res.data.project));
        }).catch(error => {
            console.error('Error adding collaborators:', error);
        });
    };

    const send = () => {
        if (!message.trim() || !socket) return;

        const messageObject = {
            message: message.trim(),
            sender: user?.user?.email || "Unknown",
            user: {
                email: user?.user?.email || "Unknown",
                _id: user?.user?._id || 'unknown',
                name: user?.user?.name || user?.user?.email
            },
            timestamp: new Date().toISOString(),
            projectId: project._id
        };

        console.log('Sending message:', messageObject);

        // Send to other collaborators via socket (for live chat only)
        sendMessage('project-message', messageObject);

        // Add to local chat (frontend storage only)
        appendMessage(messageObject, 'outgoing');
        setMessage("");
    };

    const appendMessage = (messageObject, type = 'incoming') => {
        const messageWithType = { ...messageObject, type };
        setMessages(prev => [...prev, messageWithType]);
    };

    const scrollToBottom = () => {
        if (messageBox.current) {
            messageBox.current.scrollTop = messageBox.current.scrollHeight;
        }
    };

    const handleFileChange = (filename, content) => {
        const updatedFileTree = {
            ...fileTree,
            [filename]: {
                content: content,
            },
        };
        setFileTree(updatedFileTree);
        setHasUnsavedChanges(true);

        // Send file change to other collaborators
        if (socket && isConnected) {
            socket.emit('file-change', {
                filename,
                content,
                projectId: project._id,
                user: {
                    _id: user.user._id,
                    email: user.user.email
                }
            });
        }

        // Also send updated file tree via regular message system
        if (socket && isConnected) {
            const messageObject = {
                fileTree: updatedFileTree,
                sender: user?.user?.email || "Unknown",
                user: {
                    email: user?.user?.email || "Unknown",
                    _id: user?.user?._id || 'unknown'
                },
                projectId: project._id,
                timestamp: new Date().toISOString()
            };
            sendMessage('project-message', messageObject);
            console.log('Sent file tree update to collaborators');
        }
    };

    const createNewFile = () => {
        const filename = prompt('Enter filename:');
        if (filename && !fileTree[filename]) {
            const updatedFileTree = {
                ...fileTree,
                [filename]: { content: '' }
            };
            setFileTree(updatedFileTree);
            setCurrentFile(filename);
            setOpenFiles([...new Set([...openFiles, filename])]);
            setHasUnsavedChanges(true);

            // Send updated file tree to other collaborators
            if (socket && isConnected) {
                const messageObject = {
                    fileTree: updatedFileTree,
                    sender: user?.user?.email || "Unknown",
                    user: {
                        email: user?.user?.email || "Unknown",
                        _id: user?.user?._id || 'unknown'
                    },
                    projectId: project._id,
                    timestamp: new Date().toISOString()
                };
                sendMessage('project-message', messageObject);
            }
        }
    };

    const deleteFile = (filename) => {
        if (window.confirm(`Are you sure you want to delete ${filename}?`)) {
            const updatedFileTree = { ...fileTree };
            delete updatedFileTree[filename];
            setFileTree(updatedFileTree);
            setHasUnsavedChanges(true);

            if (currentFile === filename) {
                setCurrentFile(null);
            }
            setOpenFiles(openFiles.filter(file => file !== filename));

            // Send updated file tree to other collaborators
            if (socket && isConnected) {
                const messageObject = {
                    fileTree: updatedFileTree,
                    sender: user?.user?.email || "Unknown",
                    user: {
                        email: user?.user?.email || "Unknown",
                        _id: user?.user?._id || 'unknown'
                    },
                    projectId: project._id,
                    timestamp: new Date().toISOString()
                };
                sendMessage('project-message', messageObject);
            }
        }
    };

    const closeFile = (filename) => {
        setOpenFiles(openFiles.filter(file => file !== filename));
        if (currentFile === filename && openFiles.length > 1) {
            const remainingFiles = openFiles.filter(file => file !== filename);
            setCurrentFile(remainingFiles[0] || null);
        } else if (currentFile === filename) {
            setCurrentFile(null);
        }
    };

    // Keyboard shortcut for save (Ctrl+S)
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.ctrlKey && e.key === 's') {
                e.preventDefault();
                if (Object.keys(fileTree).length > 0) {
                    saveFileTree(fileTree);
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [fileTree]);

    return (
        <main className='h-screen w-screen flex bg-gray-100'>
            <section className="left relative flex flex-col h-screen w-96 bg-slate-300">
                <header className='flex justify-between items-center p-2 px-4 w-full bg-slate-100 absolute z-10 top-0'>
                    <button
                        className='flex gap-2 items-center px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors'
                        onClick={() => setIsModalOpen(true)}
                    >
                        <i className="ri-add-fill mr-1"></i>
                        <p>Add collaborator</p>
                    </button>

                    {/* Enhanced Save Button with Status */}
                    {Object.keys(fileTree).length > 0 && (
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => saveFileTree(fileTree)}
                                disabled={isSaving}
                                className={`
                                    flex items-center gap-2 px-3 py-1 text-sm font-medium rounded transition-all duration-200
                                    ${hasUnsavedChanges
                                        ? 'bg-orange-500 hover:bg-orange-600 text-white shadow-md'
                                        : 'bg-green-500 hover:bg-green-600 text-white'
                                    }
                                    ${isSaving
                                        ? 'bg-gray-400 cursor-not-allowed'
                                        : 'hover:shadow-lg active:scale-95'
                                    }
                                `}
                                title={hasUnsavedChanges ? 'Save changes (Ctrl+S)' : 'All changes saved'}
                            >
                                {isSaving ? (
                                    <>
                                        <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                        <span>Saving...</span>
                                    </>
                                ) : (
                                    <>
                                        <i className={`ri-${hasUnsavedChanges ? 'save' : 'check'}-line`}></i>
                                        <span>{hasUnsavedChanges ? 'Save' : 'Saved'}</span>
                                    </>
                                )}
                            </button>

                            {/* Last saved indicator */}
                            {lastSaved && !hasUnsavedChanges && (
                                <span className="text-xs text-gray-600" title={`Last saved: ${lastSaved.toLocaleString()}`}>
                                    {lastSaved.toLocaleTimeString()}
                                </span>
                            )}
                        </div>
                    )}

                    <div className="flex gap-2 items-center">
                        {/* Clear Chat Button */}
                        {messages.length > 0 && (
                            <button
                                onClick={clearChat}
                                className="p-2 hover:bg-red-100 text-red-600 rounded transition-colors"
                                title="Clear chat history"
                            >
                                <i className="ri-delete-bin-line"></i>
                            </button>
                        )}

                        {/* Connection Status Indicators */}
                        <div
                            className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}
                            title={isConnected ? 'Connected to Server' : 'Disconnected from Server'}
                        ></div>
                        <div
                            className={`w-3 h-3 rounded-full ${isContainerReady ? 'bg-green-500' : 'bg-red-500'}`}
                            title={isContainerReady ? 'WebContainer Ready' : 'WebContainer Loading'}
                        ></div>
                        <span className="text-xs text-slate-600">
                            {onlineUsers.size} online
                        </span>
                        <button
                            onClick={() => setIsSidePanelOpen(!isSidePanelOpen)}
                            className='p-2 hover:bg-slate-200 rounded transition-colors'
                        >
                            <i className="ri-group-fill"></i>
                        </button>
                    </div>
                </header>

                <div className="conversation-area pt-14 pb-2 flex flex-col h-full">
                    <div
                        ref={messageBox}
                        className="message-box flex-grow overflow-y-auto p-2 flex flex-col gap-2"
                    >
                        {messages.length === 0 && (
                            <div className="text-center text-gray-500 py-8">
                                <div className="text-4xl mb-2">💬</div>
                                <p className="text-sm">Chat history is stored locally</p>
                                <p className="text-xs mt-1">Start a conversation with AI or collaborators</p>
                            </div>
                        )}

                        {messages.map((msg, index) => {
                            const isAI = msg.user?._id === 'ai' || msg.type === 'ai';
                            const isSystem = msg.user?._id === 'system' || msg.type === 'system';
                            const isOutgoing = msg.type === 'outgoing';

                            if (isSystem) {
                                return (
                                    <div key={index} className="text-center text-xs text-gray-500 py-1">
                                        {msg.message}
                                    </div>
                                );
                            }

                            return (
                                <div
                                    key={index}
                                    className={`message max-w-[75%] flex flex-col ${isOutgoing ? 'ml-auto' : 'ml-0'}`}
                                >
                                    <div className="bg-white p-3 rounded-xl shadow max-w-xs w-fit">
                                        <small className="text-gray-600 text-xs block mb-1">
                                            {isAI ? '🤖 AI Assistant' : msg.sender || msg.user?.email || 'Unknown'}
                                            {msg.timestamp && (
                                                <span className="ml-2 text-gray-400">
                                                    {new Date(msg.timestamp).toLocaleTimeString()}
                                                </span>
                                            )}
                                        </small>

                                        <div className="text-gray-900 text-sm break-words">
                                            {isAI ? (
                                                <div className="overflow-auto text-white bg-slate-950 p-2 rounded">
                                                    <Markdown>{msg.message}</Markdown>
                                                </div>
                                            ) : (
                                                <p>{msg.message}</p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <div className="inputField w-full flex items-center bg-white border-t p-2">
                        <input
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && send()}
                            className="flex-grow p-2 px-4 rounded-full border border-gray-300 outline-none"
                            type="text"
                            placeholder="Ask AI to generate code or chat with collaborators..."
                            disabled={!isConnected}
                        />
                        <button
                            onClick={send}
                            disabled={!isConnected || !message.trim()}
                            className="ml-2 bg-blue-500 text-white px-4 py-2 rounded-full shadow hover:bg-blue-600 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                        >
                            <i className="ri-send-plane-fill"></i>
                        </button>
                    </div>
                </div>

                <div
                    className={`sidePanel fixed top-0 left-0 h-full w-80 bg-white shadow-lg z-50 transform transition-transform duration-300 ease-in-out ${isSidePanelOpen ? 'translate-x-0' : '-translate-x-full'}`}
                >
                    <header className='flex items-center justify-between px-4 py-3 bg-slate-700 text-white shadow-md'>
                        <h2 className='text-lg font-semibold'>Project Collaborators</h2>
                        <button onClick={() => setIsSidePanelOpen(false)} className='text-2xl hover:text-red-400 transition'>
                            <i className='ri-close-line'></i>
                        </button>
                    </header>
                    <div className="users p-4 overflow-y-auto h-full">
                        {project?.users?.length > 0 ? (
                            project.users.map((projectUser, index) => {
                                const isOnline = onlineUsers.has(projectUser._id);
                                return (
                                    <div
                                        key={index}
                                        className="user flex items-center gap-3 cursor-pointer hover:bg-slate-100 p-2 rounded-lg transition"
                                    >
                                        <div className="relative">
                                            <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center text-slate-600">
                                                <i className="ri-user-fill text-lg"></i>
                                            </div>
                                            <div className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white ${isOnline ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                                        </div>
                                        <div>
                                            <h1 className="text-sm text-slate-800 font-medium">{projectUser.email}</h1>
                                            <div className="flex items-center gap-2">
                                                <div className={`w-2 h-2 rounded-full ${isOnline ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                                                <span className="text-xs text-slate-500">{isOnline ? 'Online' : 'Offline'}</span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })
                        ) : (
                            <p className="text-slate-500 text-sm text-center mt-4">No collaborators added yet.</p>
                        )}
                    </div>
                </div>
            </section>


            <section className='right bg-gray-50 flex-grow h-full flex flex-col'>
                <div className="flex flex-grow">
                    {/* File Explorer */}
                    <div className='explorer h-full w-64 bg-slate-400 border-r border-slate-400 flex flex-col'>
                        <div className="flex justify-between items-center p-2 bg-slate-500">
                            <h3 className="text-white font-semibold">Project Files</h3>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={createNewFile}
                                    className="text-white hover:bg-slate-600 p-1 rounded transition-colors"
                                    title="Create new file"
                                >
                                    <i className="ri-add-fill"></i>
                                </button>

                                {/* Quick Save Button in File Explorer */}
                                {Object.keys(fileTree).length > 0 && hasUnsavedChanges && (
                                    <button
                                        onClick={() => saveFileTree(fileTree)}
                                        disabled={isSaving}
                                        className="text-orange-300 hover:text-white hover:bg-orange-600 p-1 rounded transition-colors"
                                        title="Quick save all files"
                                    >
                                        <i className="ri-save-line"></i>
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="file-tree w-full flex-grow overflow-y-auto">
                            {Object.keys(fileTree).map((file, index) => (
                                <div key={index} className="flex items-center group">
                                    <button
                                        onClick={() => {
                                            setCurrentFile(file);
                                            setOpenFiles([...new Set([...openFiles, file])]);
                                        }}
                                        className='tree-element flex-grow text-left hover:bg-slate-300 transition-colors duration-200 cursor-pointer p-3 px-4 flex items-center border-b border-slate-200'
                                    >
                                        <span className="mr-2">
                                            {file.endsWith('.js') || file.endsWith('.jsx') ? '📄' :
                                                file.endsWith('.json') ? '⚙️' :
                                                    file.endsWith('.md') ? '📝' :
                                                        file.endsWith('.css') ? '🎨' :
                                                            file.endsWith('.html') ? '🌐' :
                                                                file.endsWith('.ts') || file.endsWith('.tsx') ? '🔷' : '📄'}
                                        </span>
                                        <p className='font-semibold text-base text-slate-800 truncate'>{file}</p>
                                    </button>
                                    <button
                                        onClick={() => deleteFile(file)}
                                        className="opacity-0 group-hover:opacity-100 text-red-600 hover:bg-red-100 p-2 transition-opacity"
                                        title="Delete file"
                                    >
                                        <i className="ri-delete-bin-line"></i>
                                    </button>
                                </div>
                            ))}
                            {Object.keys(fileTree).length === 0 && (
                                <div className="p-4 text-center text-slate-600">
                                    <div className="text-4xl mb-2">📁</div>
                                    <p className="text-sm">No files yet</p>
                                    <p className="text-xs mt-1">Ask AI to generate code</p>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Code Editor */}
                    <div className="code-editor flex flex-col flex-grow h-full">
                        {currentFile && (
                            <>
                                {/* File Tabs with Save Indicator */}
                                <div className='top flex items-center justify-between w-full bg-slate-200 px-2 py-1 border-b border-slate-400'>
                                    <div className="flex items-center flex-grow overflow-x-auto">
                                        {openFiles.map((file, index) => (
                                            <div key={index} className="flex items-center flex-shrink-0">
                                                <button
                                                    onClick={() => setCurrentFile(file)}
                                                    className={`open-file cursor-pointer px-4 py-2 mx-1 rounded-t-md text-sm font-medium transition-colors flex items-center gap-2 ${currentFile === file
                                                        ? 'bg-white text-black border border-b-transparent'
                                                        : 'bg-slate-300 text-gray-700 hover:bg-slate-100'
                                                        }`}
                                                >
                                                    <span>{file}</span>
                                                    {hasUnsavedChanges && (
                                                        <div className="w-2 h-2 bg-orange-500 rounded-full" title="Unsaved changes"></div>
                                                    )}
                                                </button>
                                                <button
                                                    onClick={() => closeFile(file)}
                                                    className="text-gray-500 hover:text-red-500 ml-1 mr-2"
                                                >
                                                    <i className="ri-close-line"></i>
                                                </button>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Save Button in Editor Header */}
                                    {hasUnsavedChanges && (
                                        <button
                                            onClick={() => saveFileTree(fileTree)}
                                            disabled={isSaving}
                                            className="ml-4 flex items-center gap-2 px-3 py-1 bg-blue-500 hover:bg-blue-600 text-white text-sm rounded transition-colors disabled:bg-gray-400"
                                        >
                                            <i className="ri-save-line"></i>
                                            <span className="hidden sm:inline">{isSaving ? 'Saving...' : 'Save All'}</span>
                                        </button>
                                    )}
                                </div>

                                {/* Editor */}
                                <div className='bottom flex-grow overflow-auto'>
                                    {fileTree[currentFile] && (
                                        <textarea
                                            value={fileTree[currentFile].content}
                                            onChange={(e) => handleFileChange(currentFile, e.target.value)}
                                            className='w-full h-full p-4 bg-white text-sm font-mono resize-none outline-none border-none'
                                            spellCheck={false}
                                            placeholder={`Editing ${currentFile}...`}
                                        />
                                    )}
                                </div>
                            </>
                        )}

                        {!currentFile && (
                            <div className="flex-grow flex items-center justify-center bg-white">
                                <div className="text-center text-gray-500">
                                    <div className="text-6xl mb-4">🤖</div>
                                    <p className="text-lg font-medium">Collaborative AI Code Editor</p>
                                    <p className="text-sm mt-2">Ask AI to generate code files</p>
                                    <p className="text-sm">Files will appear here and run in WebContainer</p>
                                    <p className="text-xs mt-4 text-gray-400">
                                        Status: {isConnected ? '🟢 Connected' : '🔴 Disconnected'} |
                                        {onlineUsers.size} users online
                                    </p>

                                    {/* Show save status even when no file is open */}
                                    {Object.keys(fileTree).length > 0 && (
                                        <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                                            <p className="text-xs text-gray-600 mb-2">Project Status</p>
                                            <div className="flex items-center justify-center gap-3 text-xs">
                                                <span className={`flex items-center gap-1 ${hasUnsavedChanges ? 'text-orange-600' : 'text-green-600'}`}>
                                                    <i className={`ri-${hasUnsavedChanges ? 'save' : 'check'}-line`}></i>
                                                    {hasUnsavedChanges ? 'Unsaved changes' : 'All saved'}
                                                </span>
                                                {lastSaved && (
                                                    <span className="text-gray-500">
                                                        Last saved: {lastSaved.toLocaleTimeString()}
                                                    </span>
                                                )}
                                            </div>
                                            {hasUnsavedChanges && (
                                                <button
                                                    onClick={() => saveFileTree(fileTree)}
                                                    disabled={isSaving}
                                                    className="mt-2 px-3 py-1 bg-blue-500 hover:bg-blue-600 text-white text-xs rounded transition-colors disabled:bg-gray-400"
                                                >
                                                    {isSaving ? 'Saving...' : 'Save All Files'}
                                                </button>
                                            )}
                                        </div>
                                    )}

                                    {/* Chat Storage Info */}
                                    <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                                        <p className="text-xs text-blue-600 mb-1">💬 Chat Storage</p>
                                        <p className="text-xs text-blue-500">
                                            Messages are stored locally and persist across sessions
                                        </p>
                                        {messages.length > 0 && (
                                            <p className="text-xs text-blue-400 mt-1">
                                                {messages.length} messages in history
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* WebContainer Terminal */}
                <div className="webcontainer-section h-80 border-t border-slate-400 bg-slate-100 flex flex-col">
                    {/* Control Panel */}
                    <div className="controls flex items-center justify-between p-2 bg-slate-200 border-b border-slate-400">
                        <div className="flex gap-2">
                            <button
                                onClick={installDependencies}
                                disabled={!isContainerReady || isRunning}
                                className="px-3 py-1 bg-blue-500 text-white text-sm rounded hover:bg-blue-600 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
                            >
                                📦 npm install
                            </button>
                            <button
                                onClick={startDevelopmentServer}
                                disabled={!isContainerReady || isRunning}
                                className="px-3 py-1 bg-green-500 text-white text-sm rounded hover:bg-green-600 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
                            >
                                ▶️ npm start
                            </button>
                            <button
                                onClick={buildProject}
                                disabled={!isContainerReady || isRunning}
                                className="px-3 py-1 bg-orange-500 text-white text-sm rounded hover:bg-orange-600 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
                            >
                                🔨 npm build
                            </button>
                        </div>
                        <div className="flex gap-2 items-center">
                            {/* Save Button in Terminal Panel */}
                            {Object.keys(fileTree).length > 0 && (
                                <button
                                    onClick={() => saveFileTree(fileTree)}
                                    disabled={isSaving}
                                    className={`
                                        px-3 py-1 text-sm rounded transition-colors flex items-center gap-1
                                        ${hasUnsavedChanges
                                            ? 'bg-orange-500 hover:bg-orange-600 text-white'
                                            : 'bg-green-500 hover:bg-green-600 text-white'
                                        }
                                        ${isSaving ? 'bg-gray-400 cursor-not-allowed' : ''}
                                    `}
                                >
                                    <i className={`ri-${isSaving ? 'loader-4' : hasUnsavedChanges ? 'save' : 'check'}-line ${isSaving ? 'animate-spin' : ''}`}></i>
                                    {isSaving ? 'Saving' : hasUnsavedChanges ? 'Save' : 'Saved'}
                                </button>
                            )}

                            {previewUrl && (
                                <a
                                    href={previewUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-3 py-1 bg-purple-500 text-white text-sm rounded hover:bg-purple-600 transition-colors"
                                >
                                    🔗 Preview App
                                </a>
                            )}
                            <button
                                onClick={clearTerminal}
                                className="px-3 py-1 bg-gray-500 text-white text-sm rounded hover:bg-gray-600 transition-colors"
                            >
                                🗑️ Clear
                            </button>
                        </div>
                    </div>

                    {/* Terminal */}
                    <div className="terminal flex-grow overflow-auto">
                        <pre
                            ref={terminalRef}
                            className="w-full h-full p-4 bg-black text-green-400 text-sm font-mono whitespace-pre-wrap overflow-auto"
                        >
                            {terminalOutput || 'WebContainer Terminal - Ready to run AI-generated code...\n'}
                            {isRunning && <span className="animate-pulse">█</span>}
                        </pre>
                    </div>
                </div>
            </section>

            {/* Add Collaborator Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
                    <div className="relative bg-white rounded-lg shadow-lg w-full max-w-md p-4 pt-6 pb-6">
                        <div className="flex justify-between items-center border-b pb-2 mb-4">
                            <h2 className="text-lg font-semibold">Add Collaborators</h2>
                            <button onClick={() => {
                                setIsModalOpen(false);
                                setSelectedUserId(new Set());
                            }}>
                                <i className="ri-close-line text-2xl"></i>
                            </button>
                        </div>
                        <div className="max-h-64 overflow-y-auto space-y-2">
                            {users.filter(u => !project.users?.some(pu => pu._id === u._id)).map((availableUser, index) => (
                                <div key={index} className="flex items-center justify-between p-2 hover:bg-gray-100 rounded">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-slate-600">
                                            <i className="ri-user-fill"></i>
                                        </div>
                                        <div>
                                            <p className="text-sm font-medium">{availableUser.email}</p>
                                            <p className="text-xs text-gray-500">{availableUser.name || 'No name'}</p>
                                        </div>
                                    </div>
                                    <input
                                        type="checkbox"
                                        checked={selectedUserId.has(availableUser._id)}
                                        onChange={() => handleUserSelect(availableUser._id)}
                                        className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                                    />
                                </div>
                            ))}
                            {users.filter(u => !project.users?.some(pu => pu._id === u._id)).length === 0 && (
                                <p className="text-gray-500 text-sm text-center py-4">No users available to add</p>
                            )}
                        </div>
                        <div className="flex justify-end gap-2 mt-4 pt-4 border-t">
                            <button
                                onClick={() => {
                                    setIsModalOpen(false);
                                    setSelectedUserId(new Set());
                                }}
                                className="px-4 py-2 text-gray-600 bg-gray-200 rounded hover:bg-gray-300 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleAddCollaborator}
                                disabled={selectedUserId.size === 0}
                                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
                            >
                                Add {selectedUserId.size > 0 ? `(${selectedUserId.size})` : ''}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Toast Notification for Save Status (Optional) */}
            {isSaving && (
                <div className="fixed bottom-4 right-4 bg-blue-500 text-white px-4 py-2 rounded-lg shadow-lg z-50 flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Saving project files...</span>
                </div>
            )}
        </main>
    );
};

export default Project;