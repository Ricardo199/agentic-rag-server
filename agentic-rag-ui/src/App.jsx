import { useState, useRef, useEffect } from 'react';
import { Container, Row, Col, Form, Button, Spinner, Card } from 'react-bootstrap';
import ReactMarkdown from 'react-markdown';

function App() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [sessionId] = useState(() => `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`);

  const bottomRef = useRef(null);

  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [history]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    
    setLoading(true);

    try {
      const res = await fetch('http://localhost:5000/api/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: query, sessionId }),
      });

      if (!res.ok) throw new Error(`Server error: ${res.status}`);
      
      const data = await res.json();

      const newTurn = {
        userQuery: query,
        response: data.answer,
        summary: data.summary,
        followUp: data.followUp,
      };

      setHistory(prev => [...prev, newTurn]);
      setQuery('');
    } catch (err) {
      console.error('Error:', err);
      alert('Failed to get response. Check console for details.');
    } finally {
      setLoading(false);
    }
  };

  const handleFollowUp = async (index, followUpQuestion) => {
    setLoading(true);

    try {
      const res = await fetch('http://localhost:5000/api/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: followUpQuestion, sessionId }),
      });

      if (!res.ok) throw new Error(`Server error: ${res.status}`);
      
      const data = await res.json();

      setHistory(prev =>
        prev.map((turn, i) =>
          i === index
            ? {
                ...turn,
                followUpResponse: data.answer,
                followUpSummary: data.summary,
                followUpQuestions: data.followUp,
              }
            : turn
        )
      );
    } catch (err) {
      console.error('Error:', err);
      alert('Failed to get follow-up response.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container className="py-5">
      <Row className="mb-4">
        <Col md={{ span: 8, offset: 2 }}>
          <h2 className="text-center mb-4">Agentic RAG Demo</h2>
          <Form onSubmit={handleSubmit}>
            <Form.Group className="mb-3">
              <Form.Label>Ask a question:</Form.Label>
              <Form.Control
                type="text"
                placeholder="e.g. What is agentic RAG?"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                required
              />
            </Form.Group>
            <Button type="submit" variant="primary" disabled={loading}>
              {loading ? <Spinner animation="border" size="sm" /> : 'Submit'}
            </Button>
          </Form>
        </Col>
      </Row>

      {history.map((turn, index) => (
        <Row className="mb-4" key={index}>
          <Col md={{ span: 8, offset: 2 }}>
            <Card className="mb-2">
              <Card.Header>You</Card.Header>
              <Card.Body><p>{turn.userQuery}</p></Card.Body>
            </Card>

            <Card className="mb-2">
              <Card.Header>Assistant</Card.Header>
              <Card.Body>
                <ReactMarkdown>{turn.response}</ReactMarkdown>
              </Card.Body>
            </Card>

            {turn.summary?.trim() && (
              <Card className="mb-2">
                <Card.Header>Summary</Card.Header>
                <Card.Body>
                  <em>{turn.summary}</em>
                </Card.Body>
              </Card>
            )}

            {turn.followUp && (
              <>
                <Card className="mb-2">
                  <Card.Header>Suggested Follow-up Questions</Card.Header>
                  <Card.Body>
                    <div style={{ whiteSpace: 'pre-wrap' }}>
                      {turn.followUp.split('\n').filter(q => q.trim()).map((question, idx) => (
                        <Button
                          key={idx}
                          variant="light"
                          className="mb-2 d-block w-100"
                          onClick={() => handleFollowUp(index, question.trim())}
                          disabled={loading}
                        >
                          {question.trim()}
                        </Button>
                      ))}
                    </div>
                  </Card.Body>
                </Card>
              </>
            )}

            {turn.followUpResponse && (
              <Card>
                <Card.Header>Follow-Up Response</Card.Header>
                <Card.Body>
                  <ReactMarkdown>{turn.followUpResponse}</ReactMarkdown>
                </Card.Body>
              </Card>
            )}
          </Col>
        </Row>
      ))}

      <div ref={bottomRef} />
    </Container>
  );
}

export default App;
