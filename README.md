# Silent Employee Pulse

Silent Employee Pulse is a cutting-edge tool designed to collect anonymous feedback from employees regarding management practices, harnessing the power of **Zama's Fully Homomorphic Encryption (FHE) technology** to ensure privacy and security. This innovative solution allows organizations to identify areas for improvement while protecting individual identities through encrypted analysis.

## The Pain Point

In modern workplaces, collecting honest feedback from employees about management can be a daunting task. Employees often hesitate to voice their opinions due to fear of repercussions, leading to a lack of transparency and potential issues being overlooked. Organizations need a reliable mechanism to gauge employee sentiment without compromising their anonymity or trust.

## The FHE Solution

With **Zama's Fully Homomorphic Encryption**, Silent Employee Pulse offers a robust method of gathering and analyzing feedback securely. By utilizing Zama's open-source libraries, such as **Concrete**, **TFHE-rs**, and the **zama-fhe SDK**, this project enables organizations to perform encrypted operations on sensitive data. Consequently, sensitive employee insights can be aggregated and analyzed without ever exposing the individual feedback, thus fostering a more open and candid work environment.

## Key Features

- **Anonymous Feedback Encryption:** Employees submit feedback that's encrypted, ensuring their anonymity throughout the process.
- **Sentiment Homomorphic Scoring:** Implement advanced sentiment analyses on encrypted data, providing organizations with nuanced insights into employee morale without decryption.
- **Aggregated Anonymous Suggestions:** Collect and analyze suggestions in a way that maintains the anonymity of contributors.
- **Management Risk Alerts:** Automatically generate alerts for management based on sentiment trends, helping them respond to potential issues proactively.

## Technology Stack

- **Zama FHE SDK**: The backbone of our confidential computing.
- **Node.js**: For backend server management.
- **Hardhat**: For Ethereum-based smart contract deployment.
- **MongoDB**: For securely storing collected feedback data.
- **Express.js**: To build the server-side application framework.

## Directory Structure

Here’s an overview of the project's file structure:
SilentStaff
├── src
│   ├── contracts
│   │   └── SilentStaff.sol
│   ├── controllers
│   ├── models
│   ├── routes
│   └── utils
├── scripts
│   ├── deploy.js
│   └── test.js
├── tests
├── package.json
└── README.md

## Installation Guide

To get started with Silent Employee Pulse, you first need to ensure that your development environment is set up correctly.

1. Make sure you have **Node.js** installed on your machine.
2. Install the necessary dependencies by navigating to the project directory and running:bash
   npm install
   This command will fetch all required libraries, including Zama's FHE libraries, ensuring you have everything you need to get started.

**Important:** Do NOT use `git clone` or any URLs to download the project.

## Build & Run Guide

Once you have installed the required dependencies, you can proceed with building and running the application:

1. To compile smart contracts, run:bash
   npx hardhat compile

2. To deploy the contracts to your local Ethereum network, execute:bash
   npx hardhat run scripts/deploy.js --network localhost

3. To run the test suite and ensure that everything works correctly, execute:bash
   npx hardhat test

4. Finally, to start the server, use:bash
   node src/index.js

This will launch the application, allowing you to start collecting anonymous feedback.

## Code Example

To give you a taste of how to use Silent Employee Pulse, here’s a simple example of how you might submit an anonymous feedback entry:javascript
const feedback = {
    message: "Management communication could be improved.",
    category: "Management",
};

// Call the encrypted submission function
submitFeedback(feedback)
    .then(response => {
        console.log("Feedback submitted successfully:", response);
    })
    .catch(error => {
        console.error("Error submitting feedback:", error);
    });

In this example, the `submitFeedback` function will handle the encryption of the feedback data, ensuring it remains secure while being processed.

## Acknowledgements

This project is made possible thanks to the pioneering efforts of the Zama team for their groundbreaking work in fully homomorphic encryption and the invaluable open-source tools they provide. Their commitment to enabling confidential blockchain applications has been instrumental in the development of Silent Employee Pulse.