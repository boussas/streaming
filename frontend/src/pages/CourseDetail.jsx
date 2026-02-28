import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { io } from "socket.io-client";
import { useAuth } from "../context/AuthContext";
import {
  coursesAPI,
  videosAPI,
  commentsAPI,
  ratingsAPI,
  playlistsAPI,
  documentsAPI,
  quizzesAPI,
  statsAPI,
} from "../services/api";
import HlsPlayer from "../components/HlsPlayer";
import {
  FiUser,
  FiClock,
  FiUsers,
  FiStar,
  FiPlay,
  FiCheck,
  FiSend,
  FiPlus,
  FiX,
  FiFileText,
  FiHelpCircle,
  FiDownload,
  FiChevronDown,
  FiChevronUp,
  FiEye,
  FiCircle,
} from "react-icons/fi";
import "./CourseDetail.css";

export default function CourseDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const socketRef = useRef(null); // Use ref instead of state to avoid re-render loops

  const [course, setCourse] = useState(null);
  const [currentVideo, setCurrentVideo] = useState(null);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState("");
  const [userRating, setUserRating] = useState(0);
  const [loading, setLoading] = useState(true);

  // Documents and Quizzes
  const [documents, setDocuments] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [showDocuments, setShowDocuments] = useState(false);
  const [showQuizzes, setShowQuizzes] = useState(false);

  // Playlist modal
  const [showPlaylistModal, setShowPlaylistModal] = useState(false);
  const [selectedVideoForPlaylist, setSelectedVideoForPlaylist] =
    useState(null);
  const [playlists, setPlaylists] = useState([]);
  const [loadingPlaylists, setLoadingPlaylists] = useState(false);

  // Live Viewer Count
  const [liveVideoViewers, setLiveVideoViewers] = useState(0);
  const currentVideoRef = useRef(null);

  useEffect(() => {
    currentVideoRef.current = currentVideo;
  }, [currentVideo]);

  useEffect(() => {
    loadCourse();
  }, [id]);

  useEffect(() => {
    if (currentVideo) {
      loadComments();
    }
  }, [currentVideo?.id]);

  const loadComments = async () => {
    if (!currentVideo) return;
    try {
      const res = await commentsAPI.getByVideo(currentVideo.id);
      setComments(res.data.comments || []);
    } catch (e) {
      console.error("Error loading comments:", e);
    }
  };

  const loadCourse = async () => {
    try {
      const courseRes = await coursesAPI.getById(id);

      setCourse(courseRes.data.course);

      if (courseRes.data.course.videos?.length > 0) {
        setCurrentVideo(courseRes.data.course.videos[0]);
      }

      // Load documents, quizzes, and stats
      try {
        const [docsResult, quizzesResult, statsResult] = await Promise.allSettled([
          documentsAPI.getByCourse(id),
          quizzesAPI.getByCourse(id),
          statsAPI.getCourseStats(id),
        ]);

        if (docsResult.status === 'fulfilled') {
          setDocuments(docsResult.value.data.documents || []);
        }

        if (quizzesResult.status === 'fulfilled') {
          setQuizzes(quizzesResult.value.data.quizzes || []);
        }

        if (statsResult.status === 'fulfilled') {
          const courseStats = statsResult.value.data.stats;
          setCourse((prev) => ({
            ...prev,
            enrollmentCount: courseStats?.totalEnrollments || 0,
            averageRating: courseStats?.averageRating || 0,
          }));
        }
      } catch (e) {
        console.error("Error loading course details/stats:", e);
      }

      if (isAuthenticated) {
        try {
          const [ratingRes, enrollRes] = await Promise.all([
            ratingsAPI.getMyRating(id),
            coursesAPI.checkEnrollment(id)
          ]);

          if (ratingRes.data.rating) {
            setUserRating(ratingRes.data.rating);
          }

          setCourse(prev => ({ ...prev, isEnrolled: enrollRes.data.isEnrolled }));
        } catch (e) {
          console.error("Error loading user-specific course data:", e);
        }
      }
    } catch (error) {
      console.error("Error loading course:", error);
      navigate("/");
    } finally {
      setLoading(false);
    }
  };

  // Setup Socket connection for Live Video Viewer Count
  useEffect(() => {
    // Don't create a new socket if one already exists (prevents Strict Mode double-initialization)
    if (socketRef.current) {
      console.log("[SOCKET] Socket already exists, skipping initialization");
      return;
    }

    const token = localStorage.getItem("token");
    // Connect through Nginx API Gateway (port 8080) to reach Media Service
    // Start with polling since WebSocket might have issues through Nginx on some setups
    const newSocket = io(`http://${window.location.hostname}:8080`, {
      path: "/socket.io/",
      auth: { token },
      transports: ["polling", "websocket"],  // Try polling first, then upgrade to websocket
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    newSocket.on("connect", () => {
      console.log("[SOCKET] Connected with ID:", newSocket.id);
    });

    newSocket.on("video:viewers", (data) => {
      console.log("[SOCKET] Received video:viewers:", data);
      setLiveVideoViewers(data.viewerCount);
    });

    newSocket.on("connect_error", (error) => {
      console.error("[SOCKET] Connection error:", error);
    });

    newSocket.on("disconnect", (reason) => {
      console.log("[SOCKET] Disconnected:", reason);
    });

    socketRef.current = newSocket;

    // Only cleanup on REAL unmount, not Strict Mode cleanup
    return () => {
      console.log("[SOCKET] Disconnecting socket on unmount");
      newSocket.disconnect();
      socketRef.current = null;
    };
  }, []);

  // Handle joining and leaving video rooms when video changes
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !currentVideo) {
      console.log("[VIDEO] Skipping - Socket:", !!socket, "Video:", !!currentVideo);
      return;
    }

    // Wait for socket to be connected
    if (!socket.connected) {
      console.log("[VIDEO] Waiting for socket to connect...");
      const handleConnect = () => {
        console.log("[VIDEO] Socket connected, joining room for video:", currentVideo.id);
        socket.emit("video:join", { videoId: currentVideo.id });
      };
      socket.once("connect", handleConnect);
      
      return () => {
        socket.off("connect", handleConnect);
      };
    }

    // Socket is already connected, join the room
    console.log("[VIDEO] Joining room for video:", currentVideo.id);
    socket.emit("video:join", { videoId: currentVideo.id });
    console.log("[VIDEO] video:join event emitted successfully");

    return () => {
      // Leave the room when the video changes or component unmounts
      if (socket.connected && currentVideo) {
        console.log("[VIDEO] Leaving room for video:", currentVideo.id);
        socket.emit("video:leave", { videoId: currentVideo.id });
      }
      setLiveVideoViewers(0);
    };
  }, [currentVideo]);

  const handleEnroll = async () => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    try {
      await coursesAPI.enroll(id);
      setCourse({ ...course, isEnrolled: true });

      // Refresh stats to show new enrollment count
      try {
        const statsRes = await statsAPI.getCourseStats(id);
        const courseStats = statsRes.data.stats;
        setCourse(prev => ({
          ...prev,
          enrollmentCount: courseStats?.totalEnrollments || 0
        }));
      } catch (e) { }
    } catch (error) {
      console.error("Enroll error:", error);
    }
  };

  const handleUnenroll = async () => {
    if (!window.confirm("Voulez-vous vraiment vous désinscrire de ce cours ?"))
      return;

    try {
      await coursesAPI.unenroll(id);
      setCourse({ ...course, isEnrolled: false });

      // Refresh stats to show updated enrollment count
      try {
        const statsRes = await statsAPI.getCourseStats(id);
        const courseStats = statsRes.data.stats;
        setCourse(prev => ({
          ...prev,
          enrollmentCount: courseStats?.totalEnrollments || 0
        }));
      } catch (e) { }
    } catch (error) {
      console.error("Unenroll error:", error);
    }
  };

  const handleVideoProgress = async (data) => {
    if (!isAuthenticated || !currentVideo) return;

    // Update every 10 seconds
    const currentSec = Math.floor(data.currentTime);
    if (currentSec > 0 && currentSec % 10 === 0) {
      try {
        await videosAPI.updateProgress(
          currentVideo.id,
          currentSec,
          data.percent >= 90,
        );
      } catch (e) { }
    }
  };

  const handleRating = async (score) => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    try {
      await ratingsAPI.rate(id, score);
      setUserRating(score);
    } catch (error) {
      console.error("Rating error:", error);
    }
  };

  const handleComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim() || !currentVideo) return;

    try {
      const res = await commentsAPI.create(currentVideo.id, newComment);
      setComments([res.data.comment, ...comments]);
      setNewComment("");
    } catch (error) {
      console.error("Comment error:", error);
    }
  };

  // Playlist functions
  const openPlaylistModal = async (video = null) => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    if (video) {
      setSelectedVideoForPlaylist(video);
    } else if (currentVideo) {
      setSelectedVideoForPlaylist(currentVideo);
    } else {
      return; // Should not happen if button is on video
    }

    setShowPlaylistModal(true);
    setLoadingPlaylists(true);

    try {
      const res = await playlistsAPI.getAll();
      setPlaylists(res.data.playlists);
    } catch (error) {
      console.error("Error loading playlists:", error);
    } finally {
      setLoadingPlaylists(false);
    }
  };

  const addToPlaylist = async (playlistId) => {
    if (!selectedVideoForPlaylist) return;

    try {
      await playlistsAPI.addVideo(playlistId, selectedVideoForPlaylist.id);
      setShowPlaylistModal(false);
      setSelectedVideoForPlaylist(null);
      alert("Vidéo ajoutée à la playlist !");
    } catch (error) {
      if (error.response?.data?.error === "Video already in playlist") {
        alert("Cette vidéo est déjà dans cette playlist");
      } else {
        console.error("Error adding to playlist:", error);
      }
    }
  };

  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  if (loading) {
    return (
      <div className="loader">
        <div className="spinner"></div>
      </div>
    );
  }

  if (!course) return null;

  return (
    <div className="course-detail">
      <div className="course-main">
        {/* Video Player */}
        <div className="video-section">
          {currentVideo?.hlsPath ? (
            <HlsPlayer
              key={currentVideo.id}
              src={currentVideo.hlsPath.startsWith('http') ? currentVideo.hlsPath : `http://${window.location.hostname}:8080${currentVideo.hlsPath}`}
              onProgress={handleVideoProgress}
            />
          ) : (
            <div className="video-placeholder">
              <FiPlay size={48} />
              <p>Sélectionnez une vidéo</p>
            </div>
          )}
        </div>

        {/* Course Info */}
        <div className="course-info">
          <h1>{course.title}</h1>

          <div className="course-meta">
            <span>
              <FiUser /> {course.teacher?.firstName} {course.teacher?.lastName}
            </span>
            <span>
              <FiUsers /> {course.enrollmentCount || 0} étudiants
            </span>
            <span>
              <FiStar /> {course.averageRating || "N/A"}
            </span>

            {currentVideo && liveVideoViewers > 0 && (
              <span
                className="live-viewers-badge"
                title="Personnes regardant cette vidéo en ce moment"
              >
                <span className="live-dot-pulse"></span>
                <FiEye /> {liveVideoViewers}{" "}
                {liveVideoViewers > 1
                  ? "personnes regardent"
                  : "personne regarde"}
              </span>
            )}
          </div>

          <p className="course-description">{course.description}</p>

          <div className="course-actions-row">
            {!course.isEnrolled && user?.role === "STUDENT" && (
              <button className="btn btn-primary" onClick={handleEnroll}>
                S'inscrire au cours
              </button>
            )}
            {course.isEnrolled && user?.role === "STUDENT" && (
              <button
                className="btn btn-secondary danger"
                onClick={handleUnenroll}
              >
                Se désinscrire
              </button>
            )}

            {isAuthenticated && currentVideo && (
              <button
                className="btn btn-secondary"
                onClick={() => openPlaylistModal(currentVideo)}
              >
                <FiPlus /> Ajouter la vidéo à une playlist
              </button>
            )}
          </div>

          {/* Rating */}
          {isAuthenticated && course.isEnrolled && (
            <div className="rating-section">
              <h4>Noter ce cours</h4>
              <div className="rating-stars">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    className={`star-btn ${star <= userRating ? "active" : ""}`}
                    onClick={() => handleRating(star)}
                  >
                    <FiStar />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Comments */}
        <div className="comments-section">
          <h3>Commentaires ({comments.length})</h3>

          {isAuthenticated && (
            <form onSubmit={handleComment} className="comment-form">
              <input
                type="text"
                className="input"
                placeholder="Ajouter un commentaire..."
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
              />
              <button type="submit" className="btn btn-primary">
                <FiSend />
              </button>
            </form>
          )}

          <div className="comments-list">
            {comments.map((comment) => (
              <div key={comment.id} className="comment">
                <div className="comment-avatar">
                  {comment.user?.firstName?.[0]}
                  {comment.user?.lastName?.[0]}
                </div>
                <div className="comment-content">
                  <span className="comment-author">
                    {comment.user?.firstName} {comment.user?.lastName}
                  </span>
                  <p>{comment.content}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Sidebar - Video List */}
      <aside className="course-sidebar">
        <h3>Contenu du cours</h3>
        <div className="video-list">
          {course.videos?.map((video, index) => (
            <button
              key={video.id}
              className={`video-item ${currentVideo?.id === video.id ? "active" : ""}`}
              onClick={() => setCurrentVideo(video)}
            >
              <span className="video-number">{index + 1}</span>
              <div className="video-info">
                <span className="video-title">{video.title}</span>
                <span className="video-duration">
                  <FiClock /> {formatDuration(video.duration)}
                </span>
              </div>
              <div
                className="video-actions-hover"
                onClick={(e) => {
                  e.stopPropagation();
                  openPlaylistModal(video);
                }}
              >
                <FiPlus title="Ajouter à une playlist" />
              </div>
            </button>
          ))}
        </div>

        {/* Documents Section */}
        {documents.length > 0 && (
          <div className="sidebar-section">
            <button
              className="section-toggle"
              onClick={() => setShowDocuments(!showDocuments)}
            >
              <FiFileText />
              <span>Documents ({documents.length})</span>
              {showDocuments ? <FiChevronUp /> : <FiChevronDown />}
            </button>
            {showDocuments && (
              <div className="documents-list">
                {documents.map((doc) => (
                  <a
                    key={doc.id}
                    href={`http://${window.location.hostname}:8080/uploads/documents/${doc.filename}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="document-item"
                  >
                    <FiFileText />
                    <span className="doc-title">{doc.title}</span>
                    <FiDownload className="download-icon" />
                  </a>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Quizzes Section */}
        {quizzes.length > 0 && (
          <div className="sidebar-section">
            <button
              className="section-toggle"
              onClick={() => setShowQuizzes(!showQuizzes)}
            >
              <FiHelpCircle />
              <span>Quiz ({quizzes.length})</span>
              {showQuizzes ? <FiChevronUp /> : <FiChevronDown />}
            </button>
            {showQuizzes && (
              <div className="quizzes-list">
                {quizzes.map((quiz) => (
                  <Link
                    key={quiz.id}
                    to={`/quizzes/${quiz.id}`}
                    className="quiz-item"
                  >
                    <FiHelpCircle />
                    <div className="quiz-info">
                      <span className="quiz-title">{quiz.title}</span>
                      <span className="quiz-meta">
                        {quiz._count?.questions || 0} questions
                      </span>
                    </div>
                    <FiPlay className="start-icon" />
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </aside>

      {/* Playlist Modal */}
      {showPlaylistModal && (
        <div
          className="modal-overlay"
          onClick={() => setShowPlaylistModal(false)}
        >
          <div
            className="modal playlist-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2>Ajouter à une playlist</h2>
              <button
                className="btn-icon"
                onClick={() => setShowPlaylistModal(false)}
              >
                <FiX />
              </button>
            </div>

            {loadingPlaylists ? (
              <div className="modal-loading">
                <div className="spinner"></div>
              </div>
            ) : playlists.length === 0 ? (
              <div className="modal-empty">
                <p>Aucune playlist créée</p>
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    setShowPlaylistModal(false);
                    navigate("/playlists");
                  }}
                >
                  Créer une playlist
                </button>
              </div>
            ) : (
              <div className="playlist-select-list">
                {playlists.map((playlist) => (
                  <button
                    key={playlist.id}
                    className="playlist-select-item"
                    onClick={() => addToPlaylist(playlist.id)}
                  >
                    <span className="playlist-name">{playlist.name}</span>
                    <span className="playlist-count">
                      {playlist._count?.videos || 0} vidéos
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
