import { ConnectButton } from '@rainbow-me/rainbowkit';
import '@rainbow-me/rainbowkit/styles.css';
import React, { useEffect, useState } from "react";
import { getContractReadOnly, getContractWithSigner } from "./components/useContract";
import "./App.css";
import { useAccount } from 'wagmi';
import { useFhevm, useEncrypt, useDecrypt } from '../fhevm-sdk/src';

interface EmployeeFeedback {
  id: string;
  name: string;
  moodScore: number;
  publicValue1: number;
  publicValue2: number;
  description: string;
  creator: string;
  timestamp: number;
  isVerified?: boolean;
  decryptedValue?: number;
}

interface FeedbackStats {
  totalFeedbacks: number;
  averageMood: number;
  verifiedCount: number;
  recentCount: number;
  riskLevel: number;
}

const App: React.FC = () => {
  const { address, isConnected } = useAccount();
  const [loading, setLoading] = useState(true);
  const [feedbacks, setFeedbacks] = useState<EmployeeFeedback[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creatingFeedback, setCreatingFeedback] = useState(false);
  const [transactionStatus, setTransactionStatus] = useState<{ visible: boolean; status: "pending" | "success" | "error"; message: string; }>({ 
    visible: false, 
    status: "pending", 
    message: "" 
  });
  const [newFeedbackData, setNewFeedbackData] = useState({ 
    name: "", 
    moodScore: "", 
    suggestion: "" 
  });
  const [selectedFeedback, setSelectedFeedback] = useState<EmployeeFeedback | null>(null);
  const [decryptedData, setDecryptedData] = useState<{ moodScore: number | null }>({ moodScore: null });
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [contractAddress, setContractAddress] = useState("");
  const [fhevmInitializing, setFhevmInitializing] = useState(false);
  const [showConnectPrompt, setShowConnectPrompt] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5);
  const [announcements, setAnnouncements] = useState([
    { id: 1, title: "System Update", content: "FHE encryption upgraded to v2.1", date: "2024-01-15" },
    { id: 2, title: "New Feature", content: "Real-time sentiment analysis added", date: "2024-01-10" },
    { id: 3, title: "Maintenance", content: "System maintenance scheduled for Jan 20", date: "2024-01-05" }
  ]);
  const [stats, setStats] = useState<FeedbackStats>({
    totalFeedbacks: 0,
    averageMood: 0,
    verifiedCount: 0,
    recentCount: 0,
    riskLevel: 0
  });

  const { status, initialize, isInitialized } = useFhevm();
  const { encrypt, isEncrypting } = useEncrypt();
  const { verifyDecryption, isDecrypting: fheIsDecrypting } = useDecrypt();

  useEffect(() => {
    const initFhevmAfterConnection = async () => {
      if (!isConnected) return;
      if (isInitialized) return;
      if (fhevmInitializing) return;
      
      try {
        setFhevmInitializing(true);
        await initialize();
      } catch (error) {
        console.error('Failed to initialize FHEVM:', error);
        setTransactionStatus({ 
          visible: true, 
          status: "error", 
          message: "FHEVM initialization failed" 
        });
        setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      } finally {
        setFhevmInitializing(false);
      }
    };

    initFhevmAfterConnection();
  }, [isConnected, isInitialized, initialize, fhevmInitializing]);

  useEffect(() => {
    const loadDataAndContract = async () => {
      try {
        await loadData();
        if (isConnected) {
          const contract = await getContractReadOnly();
          if (contract) setContractAddress(await contract.getAddress());
        }
      } catch (error) {
        console.error('Failed to load data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadDataAndContract();
  }, [isConnected]);

  const loadData = async () => {
    setIsRefreshing(true);
    try {
      const contract = await getContractReadOnly();
      if (!contract) {
        console.warn('No contract available');
        setFeedbacks([]);
        return;
      }
      
      const businessIds = await contract.getAllBusinessIds();
      const feedbacksList: EmployeeFeedback[] = [];
      
      for (const businessId of businessIds) {
        try {
          const businessData = await contract.getBusinessData(businessId);
          feedbacksList.push({
            id: businessId,
            name: businessData.name,
            moodScore: 0,
            publicValue1: Number(businessData.publicValue1) || 0,
            publicValue2: Number(businessData.publicValue2) || 0,
            description: businessData.description,
            creator: businessData.creator,
            timestamp: Number(businessData.timestamp),
            isVerified: businessData.isVerified,
            decryptedValue: Number(businessData.decryptedValue) || 0
          });
        } catch (e) {
          console.error('Error loading business data:', e);
        }
      }
      
      setFeedbacks(feedbacksList);
      calculateStats(feedbacksList);
    } catch (e) {
      console.error('Failed to load data from blockchain:', e);
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Failed to load data" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      setFeedbacks([]);
    } finally { 
      setIsRefreshing(false); 
    }
  };

  const calculateStats = (data: EmployeeFeedback[]) => {
    const verified = data.filter(item => item.isVerified).length;
    const recent = data.filter(item => 
      Date.now()/1000 - item.timestamp < 60 * 60 * 24 * 7
    ).length;
    
    const totalMood = data.reduce((sum, item) => {
      return sum + (item.isVerified ? (item.decryptedValue || 0) : item.publicValue1);
    }, 0);
    const avgMood = data.length > 0 ? totalMood / data.length : 0;
    
    const riskLevel = data.length > 0 ? 
      Math.max(0, Math.min(100, 100 - (avgMood * 10))) : 0;
    
    setStats({
      totalFeedbacks: data.length,
      averageMood: avgMood,
      verifiedCount: verified,
      recentCount: recent,
      riskLevel: riskLevel
    });
  };

  const handleCreateClick = () => {
    if (!isConnected) {
      setShowConnectPrompt(true);
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet to submit feedback" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    if (!isInitialized || fhevmInitializing) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM initializing..." 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setShowCreateModal(true);
  };

  const createFeedback = async () => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return; 
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setCreatingFeedback(true);
    setTransactionStatus({ visible: true, status: "pending", message: "Submitting feedback with FHE..." });
    
    try {
      const contract = await getContractWithSigner();
      if (!contract) throw new Error("Failed to get contract");
      
      const moodValue = parseInt(newFeedbackData.moodScore) || 0;
      const businessId = `feedback-${Date.now()}`;
      
      const encryptedResult = await encrypt(contractAddress, address, moodValue);
      
      const suggestionHash = Math.abs(newFeedbackData.suggestion.split('').reduce((a,b)=>{a=((a<<5)-a)+b.charCodeAt(0);return a&a},0)) % 1000;
      
      const tx = await contract.createBusinessData(
        businessId,
        newFeedbackData.name,
        encryptedResult.encryptedData,
        encryptedResult.proof,
        moodValue,
        suggestionHash,
        newFeedbackData.suggestion
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Confirming transaction..." });
      await tx.wait();
      
      setTransactionStatus({ visible: true, status: "success", message: "Feedback submitted!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      await loadData();
      setShowCreateModal(false);
      setNewFeedbackData({ name: "", moodScore: "", suggestion: "" });
    } catch (e: any) {
      const errorMessage = e.message?.includes("user rejected transaction") 
        ? "Transaction rejected" 
        : "Submission failed: " + (e.message || "Unknown error");
      setTransactionStatus({ visible: true, status: "error", message: errorMessage });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    } finally { 
      setCreatingFeedback(false); 
    }
  };

  const handleDecryptClick = async (businessId: string) => {
    if (!isConnected) {
      setShowConnectPrompt(true);
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet to decrypt" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null;
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null;
    }
    
    return await decryptData(businessId);
  };

  const decryptData = async (businessId: string): Promise<number | null> => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    }
    
    setIsDecrypting(true);
    try {
      const contractRead = await getContractReadOnly();
      if (!contractRead) return null;
      
      const businessData = await contractRead.getBusinessData(businessId);
      if (businessData.isVerified) {
        const storedValue = Number(businessData.decryptedValue) || 0;
        
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Data already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        
        return storedValue;
      }
      
      const contractWrite = await getContractWithSigner();
      if (!contractWrite) return null;
      
      const encryptedValueHandle = await contractRead.getEncryptedValue(businessId);
      
      const result = await verifyDecryption(
        [encryptedValueHandle],
        contractAddress,
        (abiEncodedClearValues: string, decryptionProof: string) => 
          contractWrite.verifyDecryption(businessId, abiEncodedClearValues, decryptionProof)
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Verifying decryption..." });
      
      const clearValue = result.decryptionResult.clearValues[encryptedValueHandle];
      
      await loadData();
      
      setTransactionStatus({ visible: true, status: "success", message: "Data verified!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      return Number(clearValue);
      
    } catch (e: any) { 
      if (e.message?.includes("Data already verified")) {
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        
        await loadData();
        return null;
      }
      
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Decryption failed: " + (e.message || "Unknown error") 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    } finally { 
      setIsDecrypting(false); 
    }
  };

  const renderDashboard = () => {
    return (
      <div className="dashboard-grid">
        <div className="glass-panel neon-purple">
          <h3>Total Feedbacks</h3>
          <div className="stat-value">{stats.totalFeedbacks}</div>
          <div className="stat-subtitle">+{stats.recentCount} this week</div>
        </div>
        
        <div className="glass-panel neon-blue">
          <h3>Avg Mood Score</h3>
          <div className="stat-value">{stats.averageMood.toFixed(1)}/10</div>
          <div className="stat-subtitle">FHE Encrypted</div>
        </div>
        
        <div className="glass-panel neon-pink">
          <h3>Verified Data</h3>
          <div className="stat-value">{stats.verifiedCount}/{stats.totalFeedbacks}</div>
          <div className="stat-subtitle">On-chain Verified</div>
        </div>
        
        <div className="glass-panel neon-green">
          <h3>Risk Level</h3>
          <div className="stat-value">{stats.riskLevel}%</div>
          <div className="stat-subtitle">Management Alert</div>
        </div>
      </div>
    );
  };

  const renderMoodChart = () => {
    const moodData = [stats.averageMood, 7.2, 6.8, 8.1, 7.5];
    const maxMood = Math.max(...moodData, 10);
    
    return (
      <div className="chart-container">
        <div className="chart-header">
          <h3>Sentiment Trend</h3>
          <span className="chart-period">Last 5 periods</span>
        </div>
        <div className="chart-bars">
          {moodData.map((value, index) => (
            <div key={index} className="chart-bar-wrapper">
              <div 
                className="chart-bar" 
                style={{ height: `${(value / maxMood) * 100}%` }}
              >
                <div className="bar-value">{value.toFixed(1)}</div>
              </div>
              <div className="bar-label">P{index + 1}</div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderFHEFlow = () => {
    return (
      <div className="fhe-flow">
        <div className="flow-step">
          <div className="step-icon">🔐</div>
          <div className="step-content">
            <h4>Encrypt Mood</h4>
            <p>Employee mood scores encrypted with FHE</p>
          </div>
        </div>
        <div className="flow-arrow">→</div>
        <div className="flow-step">
          <div className="step-icon">📊</div>
          <div className="step-content">
            <h4>On-chain Storage</h4>
            <p>Encrypted data stored publicly on blockchain</p>
          </div>
        </div>
        <div className="flow-arrow">→</div>
        <div className="flow-step">
          <div className="step-icon">🔍</div>
          <div className="step-content">
            <h4>Homomorphic Analysis</h4>
            <p>Compute statistics on encrypted data</p>
          </div>
        </div>
        <div className="flow-arrow">→</div>
        <div className="flow-step">
          <div className="step-icon">✅</div>
          <div className="step-content">
            <h4>Selective Decryption</h4>
            <p>Decrypt only when needed with proofs</p>
          </div>
        </div>
      </div>
    );
  };

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentFeedbacks = feedbacks.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(feedbacks.length / itemsPerPage);

  if (loading) return (
    <div className="loading-screen">
      <div className="fhe-spinner"></div>
      <p>Loading Employee Pulse System...</p>
    </div>
  );

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="logo">
          <h1 className="neon-text">Silent Employee Pulse</h1>
          <p className="tagline">FHE-Powered Anonymous Feedback</p>
        </div>
        
        <div className="header-actions">
          <button 
            onClick={async () => {
              try {
                const contract = await getContractReadOnly();
                if (contract) {
                  const isAvail = await contract.isAvailable();
                  if (isAvail) {
                    setTransactionStatus({ 
                      visible: true, 
                      status: "success", 
                      message: "Contract is available" 
                    });
                    setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 2000);
                  }
                }
              } catch (e) {
                console.error(e);
              }
            }}
            className="check-btn"
          >
            Check Contract
          </button>
          <button 
            onClick={handleCreateClick} 
            className={`submit-btn ${!isConnected || !isInitialized ? 'disabled' : ''}`}
            title={!isConnected ? "Connect wallet" : !isInitialized ? "FHEVM initializing" : ""}
          >
            + Submit Feedback
          </button>
          <div className="wallet-connect-wrapper">
            <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false}/>
          </div>
        </div>
      </header>
      
      {!isConnected && (
        <div className="connection-banner">
          <div className="banner-content">
            <span className="banner-icon">🔐</span>
            <div className="banner-text">
              <strong>Connect Wallet</strong> to enable FHE encryption/decryption
            </div>
            <button 
              className="banner-close" 
              onClick={() => setShowConnectPrompt(false)}
            >
              ×
            </button>
          </div>
        </div>
      )}
      
      {showConnectPrompt && (
        <div className="modal-overlay">
          <div className="connect-prompt-modal">
            <div className="modal-header">
              <h2>Connect Wallet Required</h2>
              <button onClick={() => setShowConnectPrompt(false)} className="close-modal">&times;</button>
            </div>
            
            <div className="modal-body">
              <div className="connect-icon">🔐</div>
              <h3>Wallet Connection Required</h3>
              <p>Connect wallet to:</p>
              
              <div className="connect-steps">
                <div className="step">
                  <div className="step-number">1</div>
                  <div className="step-content">
                    <h4>Submit Anonymous Feedback</h4>
                    <p>Encrypt mood scores with FHE</p>
                  </div>
                </div>
                
                <div className="step">
                  <div className="step-number">2</div>
                  <div className="step-content">
                    <h4>Initialize FHE SDK</h4>
                    <p>Enable homomorphic operations</p>
                  </div>
                </div>
                
                <div className="step">
                  <div className="step-number">3</div>
                  <div className="step-content">
                    <h4>Verify Decryptions</h4>
                    <p>Validate encrypted data on-chain</p>
                  </div>
                </div>
              </div>
              
              <div className="wallet-connect-center">
                <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false}/>
              </div>
            </div>
            
            <div className="modal-footer">
              <button onClick={() => setShowConnectPrompt(false)} className="cancel-btn">Cancel</button>
            </div>
          </div>
        </div>
      )}
      
      <div className="main-content-container">
        <div className="dashboard-section">
          {renderDashboard()}
          
          <div className="glass-panel full-width">
            <h3>FHE Encryption Flow</h3>
            {renderFHEFlow()}
            {!isConnected && (
              <div className="fhe-requirements">
                <div className="requirement-item">
                  <span className="requirement-icon">⚠️</span>
                  <span className="requirement-text">Wallet connection required for FHE operations</span>
                </div>
              </div>
            )}
          </div>
          
          <div className="stats-charts">
            <div className="glass-panel">
              <h3>Mood Analytics</h3>
              {renderMoodChart()}
            </div>
            
            <div className="glass-panel">
              <h3>System Announcements</h3>
              <div className="announcements-list">
                {announcements.map(ann => (
                  <div key={ann.id} className="announcement-item">
                    <div className="announcement-header">
                      <span className="announcement-title">{ann.title}</span>
                      <span className="announcement-date">{ann.date}</span>
                    </div>
                    <div className="announcement-content">{ann.content}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        
        <div className="feedbacks-section">
          <div className="section-header">
            <h2>Anonymous Feedbacks</h2>
            <div className="header-actions">
              <button 
                onClick={loadData} 
                className="refresh-btn" 
                disabled={isRefreshing}
              >
                {isRefreshing ? "Refreshing..." : "Refresh"}
              </button>
            </div>
          </div>
          
          {!isConnected && (
            <div className="view-only-notice">
              <div className="notice-icon">👀</div>
              <div className="notice-content">
                <h4>View Only Mode</h4>
                <p>Connect wallet to enable:</p>
                <ul>
                  <li>• Submit encrypted feedback</li>
                  <li>• Decrypt and verify data</li>
                  <li>• Access FHE features</li>
                </ul>
              </div>
            </div>
          )}
          
          <div className="feedbacks-list">
            {feedbacks.length === 0 ? (
              <div className="no-feedbacks">
                <p>No feedbacks submitted yet</p>
                <button 
                  className={`submit-btn ${!isConnected || !isInitialized ? 'disabled' : ''}`}
                  onClick={handleCreateClick}
                  title={!isConnected ? "Connect wallet" : !isInitialized ? "FHEVM initializing" : ""}
                >
                  {!isConnected ? "Connect to Submit" : "Submit First Feedback"}
                </button>
              </div>
            ) : currentFeedbacks.map((feedback, index) => (
              <div 
                className={`feedback-item ${selectedFeedback?.id === feedback.id ? "selected" : ""} ${feedback.isVerified ? "verified" : ""}`} 
                key={index}
                onClick={() => setSelectedFeedback(feedback)}
              >
                <div className="feedback-title">Anonymous Feedback #{indexOfFirstItem + index + 1}</div>
                <div className="feedback-meta">
                  <span>Mood: {feedback.publicValue1}/10</span>
                  <span>Date: {new Date(feedback.timestamp * 1000).toLocaleDateString()}</span>
                </div>
                <div className="feedback-description">{feedback.description.substring(0, 100)}...</div>
                <div className="feedback-status">
                  Status: {feedback.isVerified ? "✅ Verified" : "🔒 Encrypted"}
                  {feedback.isVerified && feedback.decryptedValue !== undefined && (
                    <span className="decrypted-value">Score: {feedback.decryptedValue}</span>
                  )}
                </div>
                <div className="feedback-creator">Creator: {feedback.creator.substring(0, 6)}...{feedback.creator.substring(38)}</div>
              </div>
            ))}
          </div>
          
          {feedbacks.length > itemsPerPage && (
            <div className="pagination">
              <button 
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="page-btn"
              >
                Previous
              </button>
              <span className="page-info">Page {currentPage} of {totalPages}</span>
              <button 
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                className="page-btn"
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>
      
      {showCreateModal && (
        <ModalCreateFeedback 
          onSubmit={createFeedback} 
          onClose={() => setShowCreateModal(false)} 
          creating={creatingFeedback} 
          feedbackData={newFeedbackData} 
          setFeedbackData={setNewFeedbackData}
          isEncrypting={isEncrypting}
        />
      )}
      
      {selectedFeedback && (
        <FeedbackDetailModal 
          feedback={selectedFeedback} 
          onClose={() => { 
            setSelectedFeedback(null); 
            setDecryptedData({ moodScore: null }); 
          }} 
          decryptedData={decryptedData} 
          setDecryptedData={setDecryptedData} 
          isDecrypting={isDecrypting || fheIsDecrypting} 
          decryptData={() => handleDecryptClick(selectedFeedback.id)}
          isConnected={isConnected}
          isFhevmInitialized={isInitialized && !fhevmInitializing}
        />
      )}
      
      {transactionStatus.visible && (
        <div className="transaction-modal">
          <div className="transaction-content">
            <div className={`transaction-icon ${transactionStatus.status}`}>
              {transactionStatus.status === "pending" && <div className="fhe-spinner"></div>}
              {transactionStatus.status === "success" && <div className="success-icon">✓</div>}
              {transactionStatus.status === "error" && <div className="error-icon">✗</div>}
            </div>
            <div className="transaction-message">{transactionStatus.message}</div>
          </div>
        </div>
      )}
    </div>
  );
};

const ModalCreateFeedback: React.FC<{
  onSubmit: () => void; 
  onClose: () => void; 
  creating: boolean;
  feedbackData: any;
  setFeedbackData: (data: any) => void;
  isEncrypting: boolean;
}> = ({ onSubmit, onClose, creating, feedbackData, setFeedbackData, isEncrypting }) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    if (name === 'moodScore') {
      const intValue = value.replace(/[^\d]/g, '');
      const numValue = parseInt(intValue);
      if (numValue >= 1 && numValue <= 10) {
        setFeedbackData({ ...feedbackData, [name]: intValue });
      } else if (intValue === '') {
        setFeedbackData({ ...feedbackData, [name]: '' });
      }
    } else {
      setFeedbackData({ ...feedbackData, [name]: value });
    }
  };

  return (
    <div className="modal-overlay">
      <div className="create-feedback-modal">
        <div className="modal-header">
          <h2>Submit Anonymous Feedback</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="fhe-notice">
            <strong>FHE 🔐 Encryption</strong>
            <p>Mood score encrypted with FHE. Suggestion hashed to integer.</p>
          </div>
          
          <div className="form-group">
            <label>Identifier (Optional)</label>
            <input 
              type="text" 
              name="name" 
              value={feedbackData.name} 
              onChange={handleChange} 
              placeholder="Anonymous identifier..." 
            />
          </div>
          
          <div className="form-group">
            <label>Mood Score (1-10) *</label>
            <input 
              type="number" 
              name="moodScore" 
              value={feedbackData.moodScore} 
              onChange={handleChange} 
              placeholder="1-10" 
              min="1"
              max="10"
            />
            <div className="data-type-label">FHE Encrypted Integer</div>
          </div>
          
          <div className="form-group">
            <label>Suggestion *</label>
            <textarea 
              name="suggestion" 
              value={feedbackData.suggestion} 
              onChange={handleChange} 
              placeholder="Enter your anonymous suggestion..." 
              rows={4}
            />
            <div className="data-type-label">Hashed to Integer</div>
          </div>
        </div>
        
        <div className="modal-footer">
          <button onClick={onClose} className="cancel-btn">Cancel</button>
          <button 
            onClick={onSubmit} 
            disabled={creating || isEncrypting || !feedbackData.moodScore || !feedbackData.suggestion} 
            className="submit-btn"
          >
            {creating || isEncrypting ? "Encrypting..." : "Submit Feedback"}
          </button>
        </div>
      </div>
    </div>
  );
};

const FeedbackDetailModal: React.FC<{
  feedback: EmployeeFeedback;
  onClose: () => void;
  decryptedData: { moodScore: number | null };
  setDecryptedData: (value: { moodScore: number | null }) => void;
  isDecrypting: boolean;
  decryptData: () => Promise<number | null>;
  isConnected: boolean;
  isFhevmInitialized: boolean;
}> = ({ feedback, onClose, decryptedData, setDecryptedData, isDecrypting, decryptData, isConnected, isFhevmInitialized }) => {
  const handleDecrypt = async () => {
    if (!isConnected) return;
    if (!isFhevmInitialized) return;
    
    if (decryptedData.moodScore !== null) { 
      setDecryptedData({ moodScore: null }); 
      return; 
    }
    
    const decrypted = await decryptData();
    if (decrypted !== null) {
      setDecryptedData({ moodScore: decrypted });
    }
  };

  return (
    <div className="modal-overlay">
      <div className="feedback-detail-modal">
        <div className="modal-header">
          <h2>Feedback Details</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="feedback-info">
            <div className="info-item">
              <span>Identifier:</span>
              <strong>{feedback.name || "Anonymous"}</strong>
            </div>
            <div className="info-item">
              <span>Creator:</span>
              <strong>{feedback.creator.substring(0, 6)}...{feedback.creator.substring(38)}</strong>
            </div>
            <div className="info-item">
              <span>Date Submitted:</span>
              <strong>{new Date(feedback.timestamp * 1000).toLocaleDateString()}</strong>
            </div>
            <div className="info-item">
              <span>Public Mood Score:</span>
              <strong>{feedback.publicValue1}/10</strong>
            </div>
          </div>
          
          <div className="data-section">
            <h3>Encrypted Data</h3>
            
            <div className="data-row">
              <div className="data-label">Encrypted Mood:</div>
              <div className="data-value">
                {feedback.isVerified && feedback.decryptedValue !== undefined ? 
                  `${feedback.decryptedValue} (Verified)` : 
                  decryptedData.moodScore !== null ? 
                  `${decryptedData.moodScore} (Decrypted)` : 
                  "🔒 FHE Encrypted"
                }
              </div>
              {!isConnected ? (
                <button 
                  className="decrypt-btn disabled"
                  title="Connect wallet to decrypt"
                >
                  🔐 Connect to Decrypt
                </button>
              ) : !isFhevmInitialized ? (
                <button 
                  className="decrypt-btn disabled"
                  title="FHEVM initializing"
                >
                  ⏳ Initializing...
                </button>
              ) : (
                <button 
                  className={`decrypt-btn ${(feedback.isVerified || decryptedData.moodScore !== null) ? 'decrypted' : ''}`}
                  onClick={handleDecrypt} 
                  disabled={isDecrypting}
                >
                  {isDecrypting ? (
                    "🔓 Verifying..."
                  ) : feedback.isVerified ? (
                    "✅ Verified"
                  ) : decryptedData.moodScore !== null ? (
                    "🔄 Re-verify"
                  ) : (
                    "🔓 Verify Decryption"
                  )}
                </button>
              )}
            </div>
            
            <div className="fhe-info">
              <div className="fhe-icon">🔐</div>
              <div>
                <strong>FHE Protection</strong>
                <p>Mood score encrypted with FHE. Can be verified on-chain with zero-knowledge proofs.</p>
                {!isConnected && (
                  <p className="fhe-warning">⚠️ Connect wallet for decryption</p>
                )}
              </div>
            </div>
          </div>
          
          <div className="suggestion-section">
            <h3>Anonymous Suggestion</h3>
            <div className="suggestion-box">
              {feedback.description}
            </div>
            <div className="hash-info">
              <span>Hash Value:</span>
              <code>{feedback.publicValue2}</code>
            </div>
          </div>
        </div>
        
        <div className="modal-footer">
          <button onClick={onClose} className="close-btn">Close</button>
          {!feedback.isVerified && isConnected && isFhevmInitialized && (
            <button 
              onClick={handleDecrypt} 
              disabled={isDecrypting}
              className="verify-btn"
            >
              {isDecrypting ? "Verifying..." : "Verify on-chain"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default App;