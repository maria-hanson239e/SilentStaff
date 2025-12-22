pragma solidity ^0.8.24;

import { FHE, euint32, externalEuint32 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract SilentStaff is ZamaEthereumConfig {
    
    struct Feedback {
        string feedbackId;              
        euint32 encryptedScore;         
        uint256 publicValue1;           
        uint256 publicValue2;           
        string comment;                 
        address creator;                
        uint256 timestamp;              
        uint32 decryptedScore;          
        bool isVerified;                
    }
    

    mapping(string => Feedback) public feedbacks;
    
    string[] public feedbackIds;
    
    event FeedbackCreated(string indexed feedbackId, address indexed creator);
    event DecryptionVerified(string indexed feedbackId, uint32 decryptedScore);
    
    constructor() ZamaEthereumConfig() {
    }
    
    function createFeedback(
        string calldata feedbackId,
        externalEuint32 encryptedScore,
        bytes calldata inputProof,
        uint256 publicValue1,
        uint256 publicValue2,
        string calldata comment
    ) external {
        require(bytes(feedbacks[feedbackId].feedbackId).length == 0, "Feedback already exists");
        
        require(FHE.isInitialized(FHE.fromExternal(encryptedScore, inputProof)), "Invalid encrypted input");
        
        feedbacks[feedbackId] = Feedback({
            feedbackId: feedbackId,
            encryptedScore: FHE.fromExternal(encryptedScore, inputProof),
            publicValue1: publicValue1,
            publicValue2: publicValue2,
            comment: comment,
            creator: msg.sender,
            timestamp: block.timestamp,
            decryptedScore: 0,
            isVerified: false
        });
        
        FHE.allowThis(feedbacks[feedbackId].encryptedScore);
        
        FHE.makePubliclyDecryptable(feedbacks[feedbackId].encryptedScore);
        
        feedbackIds.push(feedbackId);
        
        emit FeedbackCreated(feedbackId, msg.sender);
    }
    
    function verifyDecryption(
        string calldata feedbackId, 
        bytes memory abiEncodedClearValue,
        bytes memory decryptionProof
    ) external {
        require(bytes(feedbacks[feedbackId].feedbackId).length > 0, "Feedback does not exist");
        require(!feedbacks[feedbackId].isVerified, "Data already verified");
        
        bytes32[] memory cts = new bytes32[](1);
        cts[0] = FHE.toBytes32(feedbacks[feedbackId].encryptedScore);
        
        FHE.checkSignatures(cts, abiEncodedClearValue, decryptionProof);
        
        uint32 decodedValue = abi.decode(abiEncodedClearValue, (uint32));
        
        feedbacks[feedbackId].decryptedScore = decodedValue;
        feedbacks[feedbackId].isVerified = true;
        
        emit DecryptionVerified(feedbackId, decodedValue);
    }
    
    function getEncryptedScore(string calldata feedbackId) external view returns (euint32) {
        require(bytes(feedbacks[feedbackId].feedbackId).length > 0, "Feedback does not exist");
        return feedbacks[feedbackId].encryptedScore;
    }
    
    function getFeedback(string calldata feedbackId) external view returns (
        uint256 publicValue1,
        uint256 publicValue2,
        string memory comment,
        address creator,
        uint256 timestamp,
        bool isVerified,
        uint32 decryptedScore
    ) {
        require(bytes(feedbacks[feedbackId].feedbackId).length > 0, "Feedback does not exist");
        Feedback storage data = feedbacks[feedbackId];
        
        return (
            data.publicValue1,
            data.publicValue2,
            data.comment,
            data.creator,
            data.timestamp,
            data.isVerified,
            data.decryptedScore
        );
    }
    
    function getAllFeedbackIds() external view returns (string[] memory) {
        return feedbackIds;
    }
    
    function isAvailable() public pure returns (bool) {
        return true;
    }
}