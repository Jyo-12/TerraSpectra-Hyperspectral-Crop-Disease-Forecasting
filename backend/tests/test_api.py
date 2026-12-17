import pytest
import torch
from fastapi.testclient import TestClient
from app.main import app

@pytest.fixture(scope='module')
def client():
    with TestClient(app) as c:
        yield c

def test_root(client):
    assert client.get('/').json()['service']=='TerraSpectra'

def test_health(client):
    assert client.get('/api/v1/health').json()=={'status':'ok','inference_ready':False,'models_ready':True}

def test_system(client):
    assert client.get('/api/v1/system').json()['ram_gib']>0

def test_models(client):
    models=client.get('/api/v1/models').json()['models']
    assert {m['id']:m['parameters'] for m in models}=={'V1':250402,'V3':524994}
    assert all(m['ready'] for m in models)

@pytest.mark.parametrize('name',['V1','V3'])
def test_forward(client,name):
    scores, classes=app.state.registry.predict(name,torch.full((1,1,204,7,7),0.3))
    assert scores.shape==classes.shape==(1,)
    assert ((scores>=0)&(scores<=1)).all()
    assert classes.item()==int(scores.item()>=app.state.registry.models[name][3])
